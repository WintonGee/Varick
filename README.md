# Varick AP Automation Agent

An AI agent that automates an Accounts Payable workflow: PO matching, GL classification, prepaid/accrual recognition, approval routing, and journal entry posting.

---

## Getting Started

### Prerequisites

- Node.js 18+
- Python 3.11+
- A [Modal](https://modal.com) account
- A [HuggingFace](https://huggingface.co) account with Meta Llama 3 license accepted

### 1. Install dependencies

```bash
npm install
```

### 2. Set up Modal secrets

Store your HuggingFace token as a Modal secret (never committed to the repo):

```bash
modal secret create huggingface HF_TOKEN=hf_your_token_here
```

### 3. Generate training data and fine-tune

```bash
python3 scripts/generate_training_data.py    # → modal/training_data.jsonl (371 examples)
modal run modal/fine_tune.py                  # LoRA fine-tuning on Modal A10G GPU
```

### 4. Deploy the inference endpoint

```bash
modal deploy modal/inference.py
```

Modal prints a URL. Copy it into `.env.local`:

```
MODAL_INFERENCE_URL=https://your-username--varick-ap-agent-classifier-classify.modal.run
```

### 5. Run the database migration

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

### 6. Start the dashboard

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 7. Seed and run

1. Click **Seed Database** on the Dashboard — populates 16 invoices, 16 vendors, 15 POs, 18 GL accounts
2. Go to **Invoices** → click **Process** on any invoice to run the full pipeline
3. Go to **Approvals** to approve/deny invoices that need human sign-off
4. Click **Run Eval** on the Dashboard to measure accuracy against 6 labeled invoices
5. Go to **Shadow Mode** to process 10 unlabeled invoices without posting (for review)

### CLI alternative

```bash
npm run seed          # Seed the database from the command line
```

---

## Input / Output Format

The assessment specifies that the agent takes a vendor invoice as input and produces journal entries as output but does not define a format. We define it as follows based on the data available in the assessment.

**Invoice input** — JSON matching our data model, seeded directly into the database. In production this would come from an ingestion endpoint or file upload. Each invoice includes: invoice ID, vendor, PO number, department, date, total amount, service period (if applicable), and line items with description, amount, unit cost, quantity, and service period.

**Classification request** — what Next.js sends to the Modal inference endpoint per line item:
```json
{
  "description": "Annual Platform License (Jan–Dec 2026)",
  "amount": 24000,
  "unit_cost": 24000,
  "service_period_start": "2026-01-01",
  "service_period_end": "2026-12-31",
  "department": "Engineering"
}
```

**Classification response** — what Modal returns:
```json
{
  "gl_account": "1310",
  "treatment": "prepaid",
  "confidence": 0.97
}
```

**Pipeline output** — journal entries written to the database and displayed in the dashboard:
```json
{
  "invoice_id": "INV-001",
  "status": "posted",
  "journal_entries": [
    {
      "entry_type": "prepaid_initial",
      "lines": [
        { "gl_account": "1310", "debit": 24000, "credit": 0, "description": "Annual Platform License" }
      ]
    }
  ],
  "amortization_schedule": [
    { "period": "2026-02", "debit_gl": "5010", "credit_gl": "1310", "amount": 2000 }
  ]
}
```

---

## Architecture Decisions

### Storage: SQL (SQLite via Drizzle ORM)

SQL over JSON for all persistent storage. Reasons:
- The assessment explicitly asks how this scales to thousands of vendors, invoices, and GL accounts — SQL handles that without redesign
- Relational integrity matters here: line items must belong to invoices, journal entry lines must balance, amortization entries must trace back to schedules
- Migrating to Postgres for multi-tenant production is a config change with Drizzle, not a data model rewrite
- JSON files would require manual querying, filtering, and aggregation logic that SQL gives for free

### Classification: LoRA Fine-Tuned Model (temp=0) + Deterministic Rule Engine

The pipeline is split into two distinct layers:

**Deterministic code handles everything rule-based:**
- PO matching and 10% tolerance validation
- Prepaid/accrual date arithmetic and amortization schedule generation
- Approval threshold routing (base rules + department overrides)
- Journal entry posting and sum verification

**LoRA adapter handles language understanding only:**
- Parsing ambiguous line item descriptions and mapping them to a GL account
- This is the only step where natural language introduces ambiguity

The model is fine-tuned with `temperature=0` (greedy decoding) at inference to maximize consistency. This is as close to deterministic as a neural network allows — the same input will produce the same output on every run.

**Why LoRA over a raw API call:**
- A base model prompted with the SOP works but can drift on edge cases
- Fine-tuning on labeled invoice data + augmented synthetic examples locks the model to our specific classification vocabulary and rules
- The feedback loop (corrections → retraining) improves accuracy over time in a measurable way

**Training data strategy:**
- 6 labeled invoices provide ~15 ground-truth line item examples — not enough alone
- Augment by generating synthetic line items that vary descriptions, amounts, and vendors while keeping GL labels correct
- As corrections accumulate via the feedback loop, retrain the adapter incrementally

**Model target:** `Mistral 7B Instruct v0.3` — chosen for strong structured output performance and no gated access requirements. Runs on Modal's A10G GPU with 4-bit quantization (bitsandbytes). Originally planned for Llama 3 8B, switched to Mistral for immediate availability without Meta's gated access approval process.

### Infrastructure: Modal (Python) for Fine-Tuning and Inference

**Why not Google Colab:** Colab was considered first as a free GPU resource, but Colab sessions time out and have no persistent GPU state — fine-tuned adapter weights are lost between sessions, and there is no way to serve a stable inference endpoint without tools like ngrok (which are fragile and not suitable for a real pipeline). Modal solves both problems: GPU jobs run to completion and persist their output, and inference is served as a stable HTTPS endpoint.

Modal provides on-demand GPU compute billed per second with stable, persistent HTTPS endpoints — no session timeouts, no tunneling tools needed.

Two Modal scripts:

- **`fine_tune.py`** — LoRA training job using HuggingFace PEFT. Run once (and again after each correction batch): `modal run fine_tune.py`. Trains on Modal's GPU, saves the adapter weights to Modal's volume storage.
- **`inference.py`** — Loads the base model + LoRA adapter and serves it as a persistent HTTPS endpoint: `modal serve inference.py`. Modal returns a stable URL the TypeScript backend calls directly for every classification request.

No local Python server. No Colab. No ngrok. The TypeScript API routes call the Modal endpoint like any other HTTP API.

### Human-in-the-Loop

When an invoice requires approval (`pending_approval` status), the pipeline pauses before posting. The dashboard displays the invoice with its proposed journal entries and a **Resume / Approve** button. Clicking it calls `/api/approve` with the invoice ID, which completes the approval record and triggers posting. A **Deny** button is also present, which writes the denial and stops the pipeline.

### Feedback Loop & Retraining

Corrections are submitted through the dashboard (reviewer selects the wrong GL and enters the correct one). Retraining triggers in two ways:

- **Automatic:** After every 10 new corrections, the system calls `modal run fine_tune.py` with the updated correction set appended to the training data
- **Manual:** A **Retrain Model** button in the dashboard triggers the same job immediately regardless of correction count

After each retrain, a new eval run is automatically triggered against the 6 labeled invoices so before/after accuracy is always visible.

### Synthetic Training Data

The 6 labeled invoices provide ~15 ground-truth line item examples — insufficient for LoRA fine-tuning alone. Synthetic examples are generated programmatically by varying descriptions, amounts, vendors, and service periods across all GL account categories while preserving correct labels. Target: 300–500 total training examples. Generation script is part of the repo (`/scripts/generate_training_data.py`) and its output is committed as the base training dataset.

### Seed Data

A **Seed Database** button in the dashboard (and a `npm run seed` CLI command) populates the database with: the Chart of Accounts, all vendors and POs referenced by the 16 invoices (6 labeled + 10 unlabeled), and all invoice + line item records. This gives a clean reproducible starting state.

### HuggingFace Access

Mistral 7B Instruct is ungated — no special license approval needed. A HuggingFace account and token are still required for model downloads. The HF token is stored as a Modal secret and never committed to the repo:

```bash
modal secret create huggingface HF_TOKEN=hf_your_token_here
```

Local development uses a `.env` file (gitignored).

### Application: Next.js (TypeScript)

Full-stack Next.js gives React for the dashboard and API routes for the agent backend in one project.

```
┌─────────────────────────────┐     ┌──────────────────────────────┐
│   Next.js (TypeScript)      │     │  Modal (Python)              │
│                             │     │                              │
│   Dashboard (React)         │     │  fine_tune.py                │
│   API routes (agent)   ─────┼────▶│  └── LoRA training (on-demand│
│   Drizzle ORM → SQLite      │     │                              │
│                             │◀────┼─  inference.py               │
└─────────────────────────────┘     │  └── Model endpoint (HTTPS)  │
                                    └──────────────────────────────┘
```

---

## Data Model

Everything the system tracks, organized by domain.

---

### `vendors`

| Field | Type | Notes |
|---|---|---|
| `vendor_id` | string (PK) | |
| `name` | string | e.g. `Cloudware Solutions` |

---

### `purchase_orders`

| Field | Type | Notes |
|---|---|---|
| `po_number` | string (PK) | e.g. `PO-2026-044` |
| `vendor_id` | string (FK → vendors) | |
| `department` | string | e.g. `Engineering`, `Marketing` |
| `approved_amount` | decimal | The amount the PO was approved for |
| `date` | date | |

---

### `invoices`

| Field | Type | Notes |
|---|---|---|
| `invoice_id` | string (PK) | e.g. `INV-001` |
| `vendor_id` | string (FK → vendors) | |
| `po_number` | string (FK → purchase_orders) | null if no PO found |
| `invoice_date` | date | |
| `department` | string | Determines approval routing |
| `total_amount` | decimal | Must match sum of line items |
| `service_period_start` | date | null if not applicable |
| `service_period_end` | date | null if not applicable |
| `status` | enum | `pending`, `po_matched`, `classified`, `pending_approval`, `approved`, `denied`, `posted`, `flagged` |
| `mode` | enum | `live`, `dry_run`, `shadow` |

---

### `invoice_line_items`

| Field | Type | Notes |
|---|---|---|
| `line_item_id` | string (PK) | |
| `invoice_id` | string (FK → invoices) | |
| `description` | string | Raw text from the invoice |
| `amount` | decimal | |
| `unit_cost` | decimal | Used for equipment capitalization threshold ($5K) |
| `quantity` | integer | |
| `service_period_start` | date | For prepaid/accrual logic |
| `service_period_end` | date | For prepaid/accrual logic |
| `gl_account` | string (FK → gl_accounts) | Assigned after classification |
| `treatment` | enum | `expense`, `prepaid`, `capitalize`, `accrual` |
| `classification_status` | enum | `pending`, `classified`, `flagged_unclassifiable` |

---

### `gl_accounts`

Static reference data — the Chart of Accounts.

| Field | Type | Notes |
|---|---|---|
| `gl_code` | string (PK) | e.g. `5010` |
| `account_name` | string | e.g. `Software & Subscriptions` |
| `category` | enum | `prepaid`, `asset`, `accrual`, `expense` |

---

### `journal_entries`

One entry per posting event (initial, amortization, accrual, reversal).

| Field | Type | Notes |
|---|---|---|
| `journal_entry_id` | string (PK) | |
| `invoice_id` | string (FK → invoices) | |
| `entry_type` | enum | `standard`, `prepaid_initial`, `amortization`, `accrual`, `accrual_reversal` |
| `status` | enum | `draft`, `posted`, `reversed` |
| `total_amount` | decimal | Must balance (debits = credits) |
| `posted_at` | timestamp | null if draft |
| `reversed_by` | string (FK → journal_entries) | Points to the reversal entry |

---

### `journal_entry_lines`

The individual debit/credit rows within a journal entry.

| Field | Type | Notes |
|---|---|---|
| `line_id` | string (PK) | |
| `journal_entry_id` | string (FK → journal_entries) | |
| `gl_account` | string (FK → gl_accounts) | |
| `debit` | decimal | 0 if credit side |
| `credit` | decimal | 0 if debit side |
| `description` | string | |
| `line_item_id` | string (FK → invoice_line_items) | Traceability back to source |

---

### `amortization_schedules`

Tracks prepaid expenses that amortize monthly (annual software, cloud reservations, insurance).

| Field | Type | Notes |
|---|---|---|
| `schedule_id` | string (PK) | |
| `line_item_id` | string (FK → invoice_line_items) | |
| `prepaid_gl_account` | string | e.g. `1310` |
| `expense_gl_account` | string | e.g. `5010` |
| `total_amount` | decimal | |
| `monthly_amount` | decimal | `total_amount / num_months` |
| `num_months` | integer | |
| `start_date` | date | |
| `end_date` | date | |

---

### `amortization_entries`

One row per monthly posting. Child of `amortization_schedules`.

| Field | Type | Notes |
|---|---|---|
| `entry_id` | string (PK) | |
| `schedule_id` | string (FK → amortization_schedules) | |
| `period_month` | date | First day of the month this covers |
| `amount` | decimal | |
| `status` | enum | `pending`, `posted` |
| `journal_entry_id` | string (FK → journal_entries) | Populated when posted |

---

### `accrual_records`

Invoices where service was delivered before the invoice date. Requires a reversal entry when paid.

| Field | Type | Notes |
|---|---|---|
| `accrual_id` | string (PK) | |
| `line_item_id` | string (FK → invoice_line_items) | |
| `gl_account` | string | `2110` for professional services, `2100` for all others |
| `amount` | decimal | |
| `service_period_end` | date | When the service concluded |
| `status` | enum | `open`, `reversed` |
| `accrual_journal_entry_id` | string (FK → journal_entries) | |
| `reversal_journal_entry_id` | string (FK → journal_entries) | Populated on reversal |

---

### `approval_records`

Approval routing decision and outcome per invoice.

| Field | Type | Notes |
|---|---|---|
| `approval_id` | string (PK) | |
| `invoice_id` | string (FK → invoices) | |
| `required_approver` | enum | `auto`, `dept_manager`, `vp_finance` |
| `override_reason` | string | e.g. `Engineering dept, all lines are cloud/software` |
| `status` | enum | `pending`, `approved`, `denied` |
| `decided_at` | timestamp | |
| `notes` | string | |

---

### `flags`

Exceptions raised during processing that require human attention.

| Field | Type | Notes |
|---|---|---|
| `flag_id` | string (PK) | |
| `invoice_id` | string (FK → invoices) | |
| `line_item_id` | string (FK → invoice_line_items) | null if invoice-level |
| `reason` | enum | `no_po`, `po_amount_tolerance_exceeded`, `unclassifiable_line_item`, `line_items_do_not_sum`, `no_approval_rule_match` |
| `details` | string | Human-readable explanation |
| `status` | enum | `open`, `resolved` |

---

### `eval_results`

Agent output vs. ground truth across the 6 labeled invoices.

| Field | Type | Notes |
|---|---|---|
| `eval_id` | string (PK) | |
| `run_id` | string | Groups results from one eval run |
| `invoice_id` | string (FK → invoices) | |
| `line_item_id` | string (FK → invoice_line_items) | null for invoice-level checks |
| `check_type` | enum | `gl_classification`, `treatment`, `approval_routing` |
| `expected_value` | string | Ground truth from labeled data |
| `actual_value` | string | What the agent produced |
| `is_correct` | boolean | |

---

### `corrections`

Human-supplied corrections fed back to improve accuracy.

| Field | Type | Notes |
|---|---|---|
| `correction_id` | string (PK) | |
| `line_item_id` | string (FK → invoice_line_items) | |
| `original_gl` | string | What the agent classified |
| `corrected_gl` | string | The correct GL account |
| `original_treatment` | enum | |
| `corrected_treatment` | enum | |
| `error_pattern` | string | Tag for categorizing the class of mistake |
| `notes` | string | |

---

### `shadow_proposals`

Draft outputs for the 10 unlabeled invoices. Never posted — held for human review.

| Field | Type | Notes |
|---|---|---|
| `proposal_id` | string (PK) | |
| `invoice_id` | string (FK → invoices) | |
| `line_item_id` | string (FK → invoice_line_items) | |
| `proposed_gl` | string | |
| `proposed_treatment` | enum | |
| `proposed_approval_route` | enum | |
| `proposed_journal_entries` | JSON | Full draft, not posted |
| `review_status` | enum | `pending`, `accepted`, `rejected` |
| `reviewer_notes` | string | |

---

## Entity Relationship Summary

```
vendors
  └── purchase_orders
        └── invoices
              ├── invoice_line_items
              │     ├── journal_entry_lines
              │     ├── amortization_schedules → amortization_entries → journal_entries
              │     ├── accrual_records → journal_entries (initial + reversal)
              │     ├── corrections
              │     └── shadow_proposals
              ├── approval_records
              ├── flags
              └── eval_results

gl_accounts (reference)
journal_entries → journal_entry_lines
```

## Multi-Tenancy Design

To extend this system for multiple tenants (companies) with isolated data, policies, and GL configurations:

**Data isolation:** Add a `tenant_id` column to every table (`invoices`, `vendors`, `purchase_orders`, `gl_accounts`, `corrections`, etc.) and enforce it at the query layer via a middleware that injects the tenant context into every Drizzle query. Migrate from a single SQLite file to Postgres with row-level security (RLS) policies — each tenant's rows are invisible to others at the database layer, not just the application layer.

**Per-tenant GL configuration:** The `gl_accounts` table becomes tenant-scoped. Each tenant can have a different Chart of Accounts with different codes, categories, and amortization mappings. The SOP rule engine reads from the tenant's GL config at runtime rather than a shared static table.

**Per-tenant approval policies:** Approval thresholds and department overrides (currently hardcoded in `approvalRouting.ts`) move to a `approval_policies` table keyed by `tenant_id`. Tenants can configure their own dollar thresholds and department rules via an admin UI.

**Per-tenant LoRA adapters:** Each tenant's correction data trains a separate LoRA adapter. Modal stores adapters in per-tenant paths on the volume (`/model-weights/{tenant_id}/lora-adapter`). The inference endpoint accepts a `tenant_id` parameter and loads the correct adapter at request time (or maintains a small in-memory cache of loaded adapters for active tenants).

**Scaling:** At thousands of tenants, switch from per-tenant adapters to a shared base model with tenant-specific few-shot examples injected into the prompt (retrieval-augmented classification). This avoids the memory and cold-start cost of loading per-tenant adapters while still personalizing classification.
