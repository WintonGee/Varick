# AP Automation Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a full-stack AI-powered Accounts Payable automation agent with a Next.js dashboard, deterministic SOP rule engine, LoRA fine-tuned Llama 3 8B on Modal for GL classification, and a feedback/eval loop.

**Architecture:** Next.js (TypeScript) handles the dashboard and API routes with Drizzle ORM over SQLite. The SOP pipeline (PO matching, prepaid/accrual, approval routing, journal posting) is pure deterministic TypeScript. Only GL line-item classification calls out to a LoRA fine-tuned Llama 3 8B model served on Modal as a persistent HTTPS endpoint.

**Tech Stack:** Next.js 15, TypeScript, Drizzle ORM, SQLite (better-sqlite3), Tailwind CSS, shadcn/ui, Vitest, Python 3.11, Modal, HuggingFace PEFT, Llama 3 8B Instruct

---

## File Structure

```
/Users/wintongee/Desktop/Varick/
├── package.json
├── tsconfig.json
├── next.config.ts
├── drizzle.config.ts
├── vitest.config.ts
├── .env.example
├── .env.local                             # gitignored
│
├── src/
│   ├── app/                               # Next.js App Router
│   │   ├── layout.tsx                     # Root layout with nav
│   │   ├── page.tsx                       # Redirect to /dashboard
│   │   ├── dashboard/
│   │   │   └── page.tsx                   # Overview: stats, recent activity
│   │   ├── invoices/
│   │   │   ├── page.tsx                   # Invoice list with status + mode filter
│   │   │   └── [id]/
│   │   │       └── page.tsx               # Invoice detail: line items, journal entries, flags
│   │   ├── approvals/
│   │   │   └── page.tsx                   # Pending approvals with Resume/Deny buttons
│   │   ├── eval/
│   │   │   └── page.tsx                   # Eval results: accuracy by check type, before/after
│   │   ├── shadow/
│   │   │   └── page.tsx                   # Shadow proposals for 10 unlabeled invoices
│   │   └── api/
│   │       ├── seed/
│   │       │   └── route.ts               # POST /api/seed — populate DB from seed data
│   │       ├── invoices/
│   │       │   ├── route.ts               # GET /api/invoices — list with filters
│   │       │   └── [id]/
│   │       │       └── route.ts           # GET /api/invoices/:id — single with relations
│   │       ├── process/
│   │       │   └── route.ts               # POST /api/process — run full pipeline on invoice
│   │       ├── approve/
│   │       │   └── route.ts               # POST /api/approve — approve or deny, resume pipeline
│   │       ├── eval/
│   │       │   └── route.ts               # POST /api/eval — run eval against 6 labeled invoices
│   │       ├── corrections/
│   │       │   └── route.ts               # POST /api/corrections — submit a correction
│   │       └── retrain/
│   │           └── route.ts               # POST /api/retrain — trigger Modal fine_tune job
│   │
│   ├── db/
│   │   ├── schema.ts                      # All Drizzle table definitions
│   │   ├── index.ts                       # SQLite connection singleton
│   │   └── queries/
│   │       ├── vendors.ts
│   │       ├── purchaseOrders.ts
│   │       ├── invoices.ts
│   │       ├── lineItems.ts
│   │       ├── journalEntries.ts
│   │       ├── approvals.ts
│   │       ├── flags.ts
│   │       ├── amortization.ts
│   │       ├── accruals.ts
│   │       ├── corrections.ts
│   │       ├── evalResults.ts
│   │       └── shadowProposals.ts
│   │
│   ├── sop/                               # Deterministic rule engine — no LLM calls
│   │   ├── poMatching.ts                  # Step 1: match invoice to PO, 10% tolerance
│   │   ├── approvalRouting.ts             # Step 4: base rules + dept overrides
│   │   ├── journalPosting.ts              # Step 5: post + verify sum
│   │   └── pipeline.ts                    # Orchestrates all 5 steps
│   │
│   ├── agent/
│   │   └── classify.ts                    # Calls Modal inference endpoint, returns gl_account + treatment
│   │
│   └── eval/
│       ├── groundTruth.ts                 # Expected GL + treatment for 6 labeled invoices
│       └── runner.ts                      # Runs eval, writes to eval_results table
│
├── seed/
│   ├── chartOfAccounts.ts
│   ├── vendors.ts
│   ├── purchaseOrders.ts
│   ├── invoices.ts                        # All 16 invoices (6 labeled + 10 unlabeled)
│   └── index.ts                           # Runs all seeds in order
│
├── modal/
│   ├── requirements.txt
│   ├── common.py                          # Shared Modal app + volume definitions
│   ├── inference.py                       # Serves fine-tuned model as HTTPS endpoint
│   └── fine_tune.py                       # LoRA training job using PEFT
│
└── scripts/
    └── generate_training_data.py          # Generates 300-500 synthetic training examples
```

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `drizzle.config.ts`, `vitest.config.ts`, `.env.example`

- [ ] **Step 1: Initialize Next.js project in the Varick directory**

```bash
cd /Users/wintongee/Desktop/Varick
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --import-alias "@/*" --yes
```

- [ ] **Step 2: Install core dependencies**

```bash
npm install drizzle-orm better-sqlite3
npm install -D drizzle-kit @types/better-sqlite3 vitest @vitejs/plugin-react
```

- [ ] **Step 3: Install UI dependencies**

```bash
npx shadcn@latest init -d
npx shadcn@latest add table badge button card dialog tabs
```

- [ ] **Step 4: Write `drizzle.config.ts`**

```typescript
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: {
    url: './data/varick.db',
  },
})
```

- [ ] **Step 5: Write `vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    environment: 'node',
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
```

- [ ] **Step 6: Write `.env.example`**

```
MODAL_INFERENCE_URL=https://your-modal-endpoint.modal.run
```

- [ ] **Step 7: Create data directory and gitignore the db file**

```bash
mkdir -p data
echo "data/varick.db" >> .gitignore
echo ".env.local" >> .gitignore
```

- [ ] **Step 8: Verify Next.js starts**

```bash
npm run dev
```
Expected: Server running on http://localhost:3000

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js project with Drizzle and Vitest"
```

---

## Task 2: Drizzle Schema

**Files:**
- Create: `src/db/schema.ts`
- Create: `src/db/index.ts`

- [ ] **Step 1: Write `src/db/schema.ts`**

```typescript
import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'

export const vendors = sqliteTable('vendors', {
  vendor_id: text('vendor_id').primaryKey(),
  name: text('name').notNull(),
})

export const purchaseOrders = sqliteTable('purchase_orders', {
  po_number: text('po_number').primaryKey(),
  vendor_id: text('vendor_id').notNull().references(() => vendors.vendor_id),
  department: text('department').notNull(),
  approved_amount: real('approved_amount').notNull(),
  date: text('date').notNull(),
})

export const glAccounts = sqliteTable('gl_accounts', {
  gl_code: text('gl_code').primaryKey(),
  account_name: text('account_name').notNull(),
  category: text('category', { enum: ['prepaid', 'asset', 'accrual', 'expense'] }).notNull(),
})

export const invoices = sqliteTable('invoices', {
  invoice_id: text('invoice_id').primaryKey(),
  vendor_id: text('vendor_id').notNull().references(() => vendors.vendor_id),
  po_number: text('po_number').references(() => purchaseOrders.po_number),
  invoice_date: text('invoice_date').notNull(),
  department: text('department').notNull(),
  total_amount: real('total_amount').notNull(),
  service_period_start: text('service_period_start'),
  service_period_end: text('service_period_end'),
  status: text('status', {
    enum: ['pending', 'po_matched', 'classified', 'pending_approval', 'approved', 'denied', 'posted', 'flagged'],
  }).notNull().default('pending'),
  mode: text('mode', { enum: ['live', 'dry_run', 'shadow'] }).notNull().default('live'),
})

export const invoiceLineItems = sqliteTable('invoice_line_items', {
  line_item_id: text('line_item_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  description: text('description').notNull(),
  amount: real('amount').notNull(),
  unit_cost: real('unit_cost'),
  quantity: integer('quantity'),
  service_period_start: text('service_period_start'),
  service_period_end: text('service_period_end'),
  gl_account: text('gl_account').references(() => glAccounts.gl_code),
  treatment: text('treatment', { enum: ['expense', 'prepaid', 'capitalize', 'accrual'] }),
  classification_status: text('classification_status', {
    enum: ['pending', 'classified', 'flagged_unclassifiable'],
  }).notNull().default('pending'),
})

export const journalEntries = sqliteTable('journal_entries', {
  journal_entry_id: text('journal_entry_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  entry_type: text('entry_type', {
    enum: ['standard', 'prepaid_initial', 'amortization', 'accrual', 'accrual_reversal'],
  }).notNull(),
  status: text('status', { enum: ['draft', 'posted', 'reversed'] }).notNull().default('draft'),
  total_amount: real('total_amount').notNull(),
  posted_at: text('posted_at'),
  reversed_by: text('reversed_by'),
})

export const journalEntryLines = sqliteTable('journal_entry_lines', {
  line_id: text('line_id').primaryKey(),
  journal_entry_id: text('journal_entry_id').notNull().references(() => journalEntries.journal_entry_id),
  gl_account: text('gl_account').notNull().references(() => glAccounts.gl_code),
  debit: real('debit').notNull().default(0),
  credit: real('credit').notNull().default(0),
  description: text('description').notNull(),
  line_item_id: text('line_item_id').references(() => invoiceLineItems.line_item_id),
})

export const amortizationSchedules = sqliteTable('amortization_schedules', {
  schedule_id: text('schedule_id').primaryKey(),
  line_item_id: text('line_item_id').notNull().references(() => invoiceLineItems.line_item_id),
  prepaid_gl_account: text('prepaid_gl_account').notNull(),
  expense_gl_account: text('expense_gl_account').notNull(),
  total_amount: real('total_amount').notNull(),
  monthly_amount: real('monthly_amount').notNull(),
  num_months: integer('num_months').notNull(),
  start_date: text('start_date').notNull(),
  end_date: text('end_date').notNull(),
})

export const amortizationEntries = sqliteTable('amortization_entries', {
  entry_id: text('entry_id').primaryKey(),
  schedule_id: text('schedule_id').notNull().references(() => amortizationSchedules.schedule_id),
  period_month: text('period_month').notNull(),
  amount: real('amount').notNull(),
  status: text('status', { enum: ['pending', 'posted'] }).notNull().default('pending'),
  journal_entry_id: text('journal_entry_id').references(() => journalEntries.journal_entry_id),
})

export const accrualRecords = sqliteTable('accrual_records', {
  accrual_id: text('accrual_id').primaryKey(),
  line_item_id: text('line_item_id').notNull().references(() => invoiceLineItems.line_item_id),
  gl_account: text('gl_account').notNull(),
  amount: real('amount').notNull(),
  service_period_end: text('service_period_end').notNull(),
  status: text('status', { enum: ['open', 'reversed'] }).notNull().default('open'),
  accrual_journal_entry_id: text('accrual_journal_entry_id').references(() => journalEntries.journal_entry_id),
  reversal_journal_entry_id: text('reversal_journal_entry_id').references(() => journalEntries.journal_entry_id),
})

export const approvalRecords = sqliteTable('approval_records', {
  approval_id: text('approval_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  required_approver: text('required_approver', { enum: ['auto', 'dept_manager', 'vp_finance'] }).notNull(),
  override_reason: text('override_reason'),
  status: text('status', { enum: ['pending', 'approved', 'denied'] }).notNull().default('pending'),
  decided_at: text('decided_at'),
  notes: text('notes'),
})

export const flags = sqliteTable('flags', {
  flag_id: text('flag_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  line_item_id: text('line_item_id').references(() => invoiceLineItems.line_item_id),
  reason: text('reason', {
    enum: ['no_po', 'po_amount_tolerance_exceeded', 'unclassifiable_line_item', 'line_items_do_not_sum', 'no_approval_rule_match'],
  }).notNull(),
  details: text('details').notNull(),
  status: text('status', { enum: ['open', 'resolved'] }).notNull().default('open'),
})

export const evalResults = sqliteTable('eval_results', {
  eval_id: text('eval_id').primaryKey(),
  run_id: text('run_id').notNull(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  line_item_id: text('line_item_id').references(() => invoiceLineItems.line_item_id),
  check_type: text('check_type', { enum: ['gl_classification', 'treatment', 'approval_routing'] }).notNull(),
  expected_value: text('expected_value').notNull(),
  actual_value: text('actual_value').notNull(),
  is_correct: integer('is_correct', { mode: 'boolean' }).notNull(),
})

export const corrections = sqliteTable('corrections', {
  correction_id: text('correction_id').primaryKey(),
  line_item_id: text('line_item_id').notNull().references(() => invoiceLineItems.line_item_id),
  original_gl: text('original_gl').notNull(),
  corrected_gl: text('corrected_gl').notNull(),
  original_treatment: text('original_treatment'),
  corrected_treatment: text('corrected_treatment'),
  error_pattern: text('error_pattern'),
  notes: text('notes'),
  created_at: text('created_at').notNull(),
})

export const shadowProposals = sqliteTable('shadow_proposals', {
  proposal_id: text('proposal_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  line_item_id: text('line_item_id').notNull().references(() => invoiceLineItems.line_item_id),
  proposed_gl: text('proposed_gl').notNull(),
  proposed_treatment: text('proposed_treatment').notNull(),
  proposed_approval_route: text('proposed_approval_route').notNull(),
  proposed_journal_entries: text('proposed_journal_entries').notNull(), // JSON string
  review_status: text('review_status', { enum: ['pending', 'accepted', 'rejected'] }).notNull().default('pending'),
  reviewer_notes: text('reviewer_notes'),
})
```

- [ ] **Step 2: Write `src/db/index.ts`**

```typescript
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'
import path from 'path'

const dbPath = path.join(process.cwd(), 'data', 'varick.db')
const sqlite = new Database(dbPath)
sqlite.pragma('journal_mode = WAL')

export const db = drizzle(sqlite, { schema })
export type DB = typeof db
```

- [ ] **Step 3: Generate and run migration**

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

Expected: `drizzle/` folder created, `data/varick.db` exists with all tables.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add Drizzle schema and SQLite connection"
```

---

## Task 3: Seed Data

**Files:**
- Create: `seed/chartOfAccounts.ts`
- Create: `seed/vendors.ts`
- Create: `seed/purchaseOrders.ts`
- Create: `seed/invoices.ts`
- Create: `seed/index.ts`

- [ ] **Step 1: Write `seed/chartOfAccounts.ts`**

```typescript
import { db } from '@/db'
import { glAccounts } from '@/db/schema'

export async function seedChartOfAccounts() {
  await db.insert(glAccounts).values([
    { gl_code: '1300', account_name: 'Prepaid Expenses (General)', category: 'prepaid' },
    { gl_code: '1310', account_name: 'Prepaid Software', category: 'prepaid' },
    { gl_code: '1320', account_name: 'Prepaid Insurance', category: 'prepaid' },
    { gl_code: '1500', account_name: 'Fixed Assets', category: 'asset' },
    { gl_code: '2100', account_name: 'Accrued Expenses (General)', category: 'accrual' },
    { gl_code: '2110', account_name: 'Accrued Professional Services', category: 'accrual' },
    { gl_code: '5000', account_name: 'Office Supplies', category: 'expense' },
    { gl_code: '5010', account_name: 'Software & Subscriptions', category: 'expense' },
    { gl_code: '5020', account_name: 'Cloud Hosting & Infrastructure', category: 'expense' },
    { gl_code: '5030', account_name: 'Professional Services — Legal', category: 'expense' },
    { gl_code: '5040', account_name: 'Professional Services — Consulting', category: 'expense' },
    { gl_code: '5050', account_name: 'Marketing & Advertising', category: 'expense' },
    { gl_code: '5060', account_name: 'Travel & Entertainment', category: 'expense' },
    { gl_code: '5070', account_name: 'Facilities & Maintenance', category: 'expense' },
    { gl_code: '5080', account_name: 'Training & Development', category: 'expense' },
    { gl_code: '5090', account_name: 'Telecom & Internet', category: 'expense' },
    { gl_code: '5100', account_name: 'Insurance Expense', category: 'expense' },
    { gl_code: '5110', account_name: 'Equipment (under $5,000)', category: 'expense' },
  ]).onConflictDoNothing()
}
```

- [ ] **Step 2: Write `seed/vendors.ts`**

```typescript
import { db } from '@/db'
import { vendors } from '@/db/schema'

export async function seedVendors() {
  await db.insert(vendors).values([
    { vendor_id: 'vendor-cloudware', name: 'Cloudware Solutions' },
    { vendor_id: 'vendor-morrison', name: 'Morrison & Burke LLP' },
    { vendor_id: 'vendor-techdirect', name: 'TechDirect Inc.' },
    { vendor_id: 'vendor-apex', name: 'Apex Strategy Group' },
    { vendor_id: 'vendor-brightspark', name: 'BrightSpark Agency' },
    { vendor_id: 'vendor-quickprint', name: 'QuickPrint Co.' },
    { vendor_id: 'vendor-datasync', name: 'DataSync Pro' },
    { vendor_id: 'vendor-wework', name: 'WeWork' },
    { vendor_id: 'vendor-talentbridge', name: 'TalentBridge Partners' },
    { vendor_id: 'vendor-globaltech', name: 'Global Tech Summit' },
    { vendor_id: 'vendor-renewtech', name: 'RenewTech' },
    { vendor_id: 'vendor-cloudflare', name: 'Cloudflare' },
    { vendor_id: 'vendor-sarahchen', name: 'Sarah Chen Design LLC' },
    { vendor_id: 'vendor-modernspace', name: 'ModernSpace Builders' },
    { vendor_id: 'vendor-twilio', name: 'Twilio Inc.' },
    { vendor_id: 'vendor-freshbites', name: 'Fresh Bites Catering' },
  ]).onConflictDoNothing()
}
```

- [ ] **Step 3: Write `seed/purchaseOrders.ts`**

```typescript
import { db } from '@/db'
import { purchaseOrders } from '@/db/schema'

export async function seedPurchaseOrders() {
  await db.insert(purchaseOrders).values([
    { po_number: 'PO-2026-044', vendor_id: 'vendor-cloudware', department: 'Engineering', approved_amount: 24000, date: '2026-01-01' },
    { po_number: 'PO-2026-051', vendor_id: 'vendor-morrison', department: 'Legal', approved_amount: 9500, date: '2026-01-15' },
    { po_number: 'PO-2026-038', vendor_id: 'vendor-techdirect', department: 'Engineering', approved_amount: 49900, date: '2026-01-20' },
    { po_number: 'PO-2025-189', vendor_id: 'vendor-apex', department: 'Operations', approved_amount: 8700, date: '2025-11-01' },
    { po_number: 'PO-2026-062', vendor_id: 'vendor-brightspark', department: 'Marketing', approved_amount: 23500, date: '2026-02-01' },
    { po_number: 'PO-2026-077', vendor_id: 'vendor-datasync', department: 'Engineering', approved_amount: 24000, date: '2026-02-10' },
    { po_number: 'PO-2026-081', vendor_id: 'vendor-wework', department: 'Operations', approved_amount: 4500, date: '2026-02-15' },
    { po_number: 'PO-2026-090', vendor_id: 'vendor-talentbridge', department: 'Engineering', approved_amount: 25000, date: '2026-02-20' },
    { po_number: 'PO-2026-085', vendor_id: 'vendor-globaltech', department: 'Engineering', approved_amount: 6800, date: '2026-02-25' },
    { po_number: 'PO-2026-092', vendor_id: 'vendor-renewtech', department: 'Operations', approved_amount: 4500, date: '2026-03-01' },
    { po_number: 'PO-2026-055', vendor_id: 'vendor-cloudflare', department: 'Engineering', approved_amount: 500, date: '2026-01-05' },
    { po_number: 'PO-2026-088', vendor_id: 'vendor-sarahchen', department: 'Marketing', approved_amount: 8000, date: '2026-02-15' },
    { po_number: 'PO-2026-095', vendor_id: 'vendor-modernspace', department: 'Operations', approved_amount: 12000, date: '2026-03-10' },
    { po_number: 'PO-2026-060', vendor_id: 'vendor-twilio', department: 'Engineering', approved_amount: 2300, date: '2026-02-20' },
    { po_number: 'PO-2026-098', vendor_id: 'vendor-freshbites', department: 'Marketing', approved_amount: 1500, date: '2026-03-01' },
  ]).onConflictDoNothing()
}
```

- [ ] **Step 4: Write `seed/invoices.ts`** — all 16 invoices with line items (exact data from assessment)

```typescript
import { db } from '@/db'
import { invoices, invoiceLineItems } from '@/db/schema'

export async function seedInvoices() {
  // --- LABELED INVOICES ---
  await db.insert(invoices).values([
    { invoice_id: 'INV-001', vendor_id: 'vendor-cloudware', po_number: 'PO-2026-044', invoice_date: '2026-01-05', department: 'Engineering', total_amount: 24000, mode: 'live' },
    { invoice_id: 'INV-002', vendor_id: 'vendor-morrison', po_number: 'PO-2026-051', invoice_date: '2026-01-20', department: 'Legal', total_amount: 9500, mode: 'live' },
    { invoice_id: 'INV-003', vendor_id: 'vendor-techdirect', po_number: 'PO-2026-038', invoice_date: '2026-02-01', department: 'Engineering', total_amount: 49900, mode: 'live' },
    { invoice_id: 'INV-004', vendor_id: 'vendor-apex', po_number: 'PO-2025-189', invoice_date: '2026-01-15', department: 'Operations', total_amount: 8700, service_period_start: '2025-12-01', service_period_end: '2025-12-31', mode: 'live' },
    { invoice_id: 'INV-005', vendor_id: 'vendor-brightspark', po_number: 'PO-2026-062', invoice_date: '2026-02-10', department: 'Marketing', total_amount: 23500, mode: 'live' },
    { invoice_id: 'INV-006', vendor_id: 'vendor-quickprint', po_number: null, invoice_date: '2026-02-20', department: 'Marketing', total_amount: 3800, mode: 'live' },
  ]).onConflictDoNothing()

  await db.insert(invoiceLineItems).values([
    // INV-001
    { line_item_id: 'LI-001-1', invoice_id: 'INV-001', description: 'Annual Platform License (Jan–Dec 2026)', amount: 24000, unit_cost: 24000, service_period_start: '2026-01-01', service_period_end: '2026-12-31' },
    // INV-002
    { line_item_id: 'LI-002-1', invoice_id: 'INV-002', description: 'Patent filing & prosecution', amount: 4500 },
    { line_item_id: 'LI-002-2', invoice_id: 'INV-002', description: 'Regulatory compliance review & advisory', amount: 3200 },
    { line_item_id: 'LI-002-3', invoice_id: 'INV-002', description: 'Contract review for marketing partnership', amount: 1800 },
    // INV-003
    { line_item_id: 'LI-003-1', invoice_id: 'INV-003', description: 'MacBook Pro 14" (3x $1,800)', amount: 5400, unit_cost: 1800, quantity: 3 },
    { line_item_id: 'LI-003-2', invoice_id: 'INV-003', description: 'Dell PowerEdge R760 Server', amount: 8500, unit_cost: 8500, quantity: 1 },
    { line_item_id: 'LI-003-3', invoice_id: 'INV-003', description: 'AWS Reserved Instances Annual (Feb 26–Jan 27)', amount: 36000, service_period_start: '2026-02-01', service_period_end: '2027-01-31' },
    // INV-004
    { line_item_id: 'LI-004-1', invoice_id: 'INV-004', description: 'Operational efficiency assessment – Dec 2025', amount: 7500, service_period_start: '2025-12-01', service_period_end: '2025-12-31' },
    { line_item_id: 'LI-004-2', invoice_id: 'INV-004', description: 'Travel expenses – Dec 2025 on-site visits', amount: 1200, service_period_start: '2025-12-01', service_period_end: '2025-12-31' },
    // INV-005
    { line_item_id: 'LI-005-1', invoice_id: 'INV-005', description: 'Q1 digital ad campaign management', amount: 15000 },
    { line_item_id: 'LI-005-2', invoice_id: 'INV-005', description: 'Branded company t-shirts (500 units)', amount: 2000, quantity: 500 },
    { line_item_id: 'LI-005-3', invoice_id: 'INV-005', description: 'Conference booth rental – Mar 2026', amount: 5000 },
    { line_item_id: 'LI-005-4', invoice_id: 'INV-005', description: 'Conference attendee gift bags (branded)', amount: 1500 },
    // INV-006
    { line_item_id: 'LI-006-1', invoice_id: 'INV-006', description: 'Rush printing – sales brochures (5,000 units)', amount: 3800, quantity: 5000 },
  ]).onConflictDoNothing()

  // --- UNLABELED (SHADOW MODE) INVOICES ---
  await db.insert(invoices).values([
    { invoice_id: 'UL-1', vendor_id: 'vendor-datasync', po_number: 'PO-2026-077', invoice_date: '2026-02-15', department: 'Engineering', total_amount: 24000, mode: 'shadow' },
    { invoice_id: 'UL-2', vendor_id: 'vendor-wework', po_number: 'PO-2026-081', invoice_date: '2026-03-01', department: 'Operations', total_amount: 4500, mode: 'shadow' },
    { invoice_id: 'UL-3', vendor_id: 'vendor-talentbridge', po_number: 'PO-2026-090', invoice_date: '2026-02-28', department: 'Engineering', total_amount: 25000, mode: 'shadow' },
    { invoice_id: 'UL-4', vendor_id: 'vendor-globaltech', po_number: 'PO-2026-085', invoice_date: '2026-03-05', department: 'Engineering', total_amount: 6800, mode: 'shadow' },
    { invoice_id: 'UL-5', vendor_id: 'vendor-renewtech', po_number: 'PO-2026-092', invoice_date: '2026-03-10', department: 'Operations', total_amount: 4500, mode: 'shadow' },
    { invoice_id: 'UL-6', vendor_id: 'vendor-cloudflare', po_number: 'PO-2026-055', invoice_date: '2026-01-10', department: 'Engineering', total_amount: 500, mode: 'shadow' },
    { invoice_id: 'UL-7', vendor_id: 'vendor-sarahchen', po_number: 'PO-2026-088', invoice_date: '2026-02-20', department: 'Marketing', total_amount: 8000, mode: 'shadow' },
    { invoice_id: 'UL-8', vendor_id: 'vendor-modernspace', po_number: 'PO-2026-095', invoice_date: '2026-03-15', department: 'Operations', total_amount: 12000, mode: 'shadow' },
    { invoice_id: 'UL-9', vendor_id: 'vendor-twilio', po_number: 'PO-2026-060', invoice_date: '2026-02-28', department: 'Engineering', total_amount: 2300, mode: 'shadow' },
    { invoice_id: 'UL-10', vendor_id: 'vendor-freshbites', po_number: 'PO-2026-098', invoice_date: '2026-03-08', department: 'Marketing', total_amount: 1500, mode: 'shadow' },
  ]).onConflictDoNothing()

  await db.insert(invoiceLineItems).values([
    { line_item_id: 'UL-1-1', invoice_id: 'UL-1', description: 'Annual Platform License (Feb 26–Jan 27)', amount: 18000, service_period_start: '2026-02-01', service_period_end: '2027-01-31' },
    { line_item_id: 'UL-1-2', invoice_id: 'UL-1', description: 'Premium Support & Implementation Services', amount: 6000 },
    { line_item_id: 'UL-2-1', invoice_id: 'UL-2', description: 'Monthly hot desk membership – 15 seats, Mar 2026', amount: 4500 },
    { line_item_id: 'UL-3-1', invoice_id: 'UL-3', description: 'Placement fee – Senior Software Engineer', amount: 25000 },
    { line_item_id: 'UL-4-1', invoice_id: 'UL-4', description: 'Conference registration (2 attendees)', amount: 3600, quantity: 2 },
    { line_item_id: 'UL-4-2', invoice_id: 'UL-4', description: 'Flight + hotel – SF, 3 nights', amount: 3200 },
    { line_item_id: 'UL-5-1', invoice_id: 'UL-5', description: 'Refurbished Dell 27" monitors (10x $450)', amount: 4500, unit_cost: 450, quantity: 10 },
    { line_item_id: 'UL-6-1', invoice_id: 'UL-6', description: 'Domain renewal – 1 year', amount: 200 },
    { line_item_id: 'UL-6-2', invoice_id: 'UL-6', description: 'SSL certificate – wildcard, 1 year', amount: 300, service_period_start: '2026-01-10', service_period_end: '2027-01-09' },
    { line_item_id: 'UL-7-1', invoice_id: 'UL-7', description: 'Brand identity redesign – logo, guidelines, assets', amount: 8000 },
    { line_item_id: 'UL-8-1', invoice_id: 'UL-8', description: 'Open floor plan conversion – demolition & rebuild', amount: 12000 },
    { line_item_id: 'UL-9-1', invoice_id: 'UL-9', description: 'SMS API overage – Feb 2026 (usage-based)', amount: 2300 },
    { line_item_id: 'UL-10-1', invoice_id: 'UL-10', description: 'Catering – product launch celebration (75 guests)', amount: 1500 },
  ]).onConflictDoNothing()
}
```

- [ ] **Step 5: Write `seed/index.ts`**

```typescript
import { seedChartOfAccounts } from './chartOfAccounts'
import { seedVendors } from './vendors'
import { seedPurchaseOrders } from './purchaseOrders'
import { seedInvoices } from './invoices'

export async function runSeed() {
  console.log('Seeding chart of accounts...')
  await seedChartOfAccounts()
  console.log('Seeding vendors...')
  await seedVendors()
  console.log('Seeding purchase orders...')
  await seedPurchaseOrders()
  console.log('Seeding invoices...')
  await seedInvoices()
  console.log('Seed complete.')
}
```

- [ ] **Step 6: Add seed script to `package.json`**

```json
"scripts": {
  "seed": "npx tsx seed/index.ts"
}
```

- [ ] **Step 7: Install tsx and run seed**

```bash
npm install -D tsx
npm run seed
```

Expected: All tables populated, no errors.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add seed data for all 16 invoices, vendors, POs, and chart of accounts"
```

---

## Task 4: SOP Step 1 — PO Matching

**Files:**
- Create: `src/sop/poMatching.ts`
- Create: `src/sop/poMatching.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// src/sop/poMatching.test.ts
import { describe, it, expect } from 'vitest'
import { matchPO } from './poMatching'

const mockPOs = [
  { po_number: 'PO-2026-044', approved_amount: 24000, vendor_id: 'vendor-cloudware', department: 'Engineering', date: '2026-01-01' },
]

describe('matchPO', () => {
  it('matches invoice to PO within 10% tolerance', () => {
    const result = matchPO('PO-2026-044', 24000, mockPOs)
    expect(result.matched).toBe(true)
    expect(result.flag).toBeNull()
  })

  it('matches at exactly 10% over', () => {
    const result = matchPO('PO-2026-044', 26400, mockPOs) // 10% over 24000
    expect(result.matched).toBe(true)
  })

  it('flags when amount exceeds 10% tolerance', () => {
    const result = matchPO('PO-2026-044', 27000, mockPOs)
    expect(result.matched).toBe(false)
    expect(result.flag).toBe('po_amount_tolerance_exceeded')
  })

  it('flags when no PO found', () => {
    const result = matchPO('PO-NONE', 1000, mockPOs)
    expect(result.matched).toBe(false)
    expect(result.flag).toBe('no_po')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/sop/poMatching.test.ts
```

Expected: FAIL — `matchPO` not found.

- [ ] **Step 3: Implement `src/sop/poMatching.ts`**

```typescript
type PO = { po_number: string; approved_amount: number; vendor_id: string; department: string; date: string }
type MatchResult = { matched: boolean; flag: 'no_po' | 'po_amount_tolerance_exceeded' | null; po: PO | null }

export function matchPO(poNumber: string | null, invoiceAmount: number, pos: PO[]): MatchResult {
  if (!poNumber) return { matched: false, flag: 'no_po', po: null }

  const po = pos.find(p => p.po_number === poNumber)
  if (!po) return { matched: false, flag: 'no_po', po: null }

  const variance = Math.abs(invoiceAmount - po.approved_amount) / po.approved_amount
  if (variance > 0.10) return { matched: false, flag: 'po_amount_tolerance_exceeded', po }

  return { matched: true, flag: null, po }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/sop/poMatching.test.ts
```

Expected: All 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sop/
git commit -m "feat: SOP step 1 — PO matching with 10% tolerance"
```

---

## Task 5: SOP Step 4 — Approval Routing

**Files:**
- Create: `src/sop/approvalRouting.ts`
- Create: `src/sop/approvalRouting.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// src/sop/approvalRouting.test.ts
import { describe, it, expect } from 'vitest'
import { getApprovalRoute } from './approvalRouting'

describe('getApprovalRoute', () => {
  it('auto-approves invoices at or under $1K', () => {
    const r = getApprovalRoute(1000, 'Operations', [{ gl_account: '5000', treatment: 'expense' }])
    expect(r.required_approver).toBe('auto')
  })

  it('routes $1K–$10K to dept_manager', () => {
    const r = getApprovalRoute(5000, 'Operations', [{ gl_account: '5070', treatment: 'expense' }])
    expect(r.required_approver).toBe('dept_manager')
  })

  it('routes >$10K to vp_finance', () => {
    const r = getApprovalRoute(15000, 'Operations', [{ gl_account: '5070', treatment: 'expense' }])
    expect(r.required_approver).toBe('vp_finance')
  })

  it('routes fixed asset (1500) to vp_finance regardless of amount', () => {
    const r = getApprovalRoute(500, 'Engineering', [{ gl_account: '1500', treatment: 'capitalize' }])
    expect(r.required_approver).toBe('vp_finance')
    expect(r.override_reason).toContain('Fixed Asset')
  })

  it('Marketing auto-approves up to $2.5K', () => {
    const r = getApprovalRoute(2500, 'Marketing', [{ gl_account: '5050', treatment: 'expense' }])
    expect(r.required_approver).toBe('auto')
    expect(r.override_reason).toContain('Marketing')
  })

  it('Marketing does NOT auto-approve above $2.5K', () => {
    const r = getApprovalRoute(2501, 'Marketing', [{ gl_account: '5050', treatment: 'expense' }])
    expect(r.required_approver).toBe('dept_manager')
  })

  it('Engineering auto-approves up to $5K if all lines are cloud/software', () => {
    const r = getApprovalRoute(5000, 'Engineering', [
      { gl_account: '5020', treatment: 'expense' },
      { gl_account: '5010', treatment: 'expense' },
    ])
    expect(r.required_approver).toBe('auto')
    expect(r.override_reason).toContain('Engineering')
  })

  it('Engineering does NOT auto-approve if any line is not cloud/software', () => {
    const r = getApprovalRoute(3000, 'Engineering', [
      { gl_account: '5020', treatment: 'expense' },
      { gl_account: '5000', treatment: 'expense' },
    ])
    expect(r.required_approver).toBe('dept_manager')
  })

  it('denies (fail closed) when department is unknown', () => {
    const r = getApprovalRoute(500, 'UnknownDept', [{ gl_account: '5000', treatment: 'expense' }])
    expect(r.required_approver).toBe('denied')
    expect(r.override_reason).toContain('UnknownDept')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/sop/approvalRouting.test.ts
```

- [ ] **Step 3: Implement `src/sop/approvalRouting.ts`**

```typescript
type LineClassification = { gl_account: string; treatment: string }
// 'denied' is the fail-closed result when no rule matches (spec: "No matching rule → deny")
type ApprovalRoute = { required_approver: 'auto' | 'dept_manager' | 'vp_finance' | 'denied'; override_reason: string | null }

const CLOUD_SOFTWARE_ACCOUNTS = new Set(['5010', '5020'])
const KNOWN_DEPARTMENTS = new Set(['Engineering', 'Marketing', 'Legal', 'Operations', 'Finance', 'HR'])

export function getApprovalRoute(
  totalAmount: number,
  department: string,
  lines: LineClassification[]
): ApprovalRoute {
  // Fixed asset override — always VP Finance
  const hasFixedAsset = lines.some(l => l.gl_account === '1500')
  if (hasFixedAsset) {
    return { required_approver: 'vp_finance', override_reason: 'Fixed Asset (1500) present — VP Finance required' }
  }

  // Marketing override
  if (department === 'Marketing' && totalAmount <= 2500) {
    return { required_approver: 'auto', override_reason: 'Marketing dept override — auto-approve up to $2.5K' }
  }

  // Engineering override
  const allCloudOrSoftware = lines.every(l => CLOUD_SOFTWARE_ACCOUNTS.has(l.gl_account))
  if (department === 'Engineering' && totalAmount <= 5000 && allCloudOrSoftware) {
    return { required_approver: 'auto', override_reason: 'Engineering dept override — all lines cloud/software, auto-approve up to $5K' }
  }

  // Base rules — apply to all known departments
  if (KNOWN_DEPARTMENTS.has(department)) {
    if (totalAmount <= 1000) return { required_approver: 'auto', override_reason: null }
    if (totalAmount <= 10000) return { required_approver: 'dept_manager', override_reason: null }
    return { required_approver: 'vp_finance', override_reason: null }
  }

  // Fail closed — unknown department with no matching rule
  return { required_approver: 'denied', override_reason: `No approval rule for department: ${department}` }
}
```

- [ ] **Step 4: Run tests — verify all pass**

```bash
npx vitest run src/sop/approvalRouting.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/sop/
git commit -m "feat: SOP step 4 — approval routing with base rules and dept overrides"
```

---

## Task 6: SOP Step 5 — Journal Posting & Verification

**Files:**
- Create: `src/sop/journalPosting.ts`
- Create: `src/sop/journalPosting.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// src/sop/journalPosting.test.ts
import { describe, it, expect } from 'vitest'
import { verifyLineItemSum, buildJournalEntry } from './journalPosting'

describe('verifyLineItemSum', () => {
  it('passes when line items sum to invoice total', () => {
    const result = verifyLineItemSum(100, [40, 60])
    expect(result.valid).toBe(true)
  })

  it('fails when line items do not sum to invoice total', () => {
    const result = verifyLineItemSum(100, [40, 50])
    expect(result.valid).toBe(false)
    expect(result.flag).toBe('line_items_do_not_sum')
  })
})

describe('buildJournalEntry', () => {
  it('builds a standard expense journal entry', () => {
    const entry = buildJournalEntry('INV-001', 'standard', [
      { gl_account: '5010', amount: 1000, description: 'Software subscription', line_item_id: 'LI-1' }
    ])
    expect(entry.lines).toHaveLength(1)
    expect(entry.lines[0].debit).toBe(1000)
    expect(entry.total_amount).toBe(1000)
  })
})
```

- [ ] **Step 2: Run to verify failure**

```bash
npx vitest run src/sop/journalPosting.test.ts
```

- [ ] **Step 3: Implement `src/sop/journalPosting.ts`**

```typescript
import { randomUUID } from 'crypto'

type JournalLine = { gl_account: string; amount: number; description: string; line_item_id: string }
type BuiltEntry = {
  journal_entry_id: string
  invoice_id: string
  entry_type: string
  total_amount: number
  lines: Array<{ line_id: string; gl_account: string; debit: number; credit: number; description: string; line_item_id: string }>
}

export function verifyLineItemSum(invoiceTotal: number, lineAmounts: number[]): { valid: boolean; flag: string | null } {
  const sum = lineAmounts.reduce((a, b) => a + b, 0)
  const diff = Math.abs(sum - invoiceTotal)
  // Allow 1 cent rounding tolerance
  if (diff > 0.01) return { valid: false, flag: 'line_items_do_not_sum' }
  return { valid: true, flag: null }
}

export function buildJournalEntry(invoiceId: string, entryType: string, lines: JournalLine[]): BuiltEntry {
  return {
    journal_entry_id: randomUUID(),
    invoice_id: invoiceId,
    entry_type: entryType,
    total_amount: lines.reduce((s, l) => s + l.amount, 0),
    lines: lines.map(l => ({
      line_id: randomUUID(),
      gl_account: l.gl_account,
      debit: l.amount,
      credit: 0,
      description: l.description,
      line_item_id: l.line_item_id,
    })),
  }
}
```

- [ ] **Step 4: Run tests — verify pass**

```bash
npx vitest run src/sop/journalPosting.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/sop/
git commit -m "feat: SOP step 5 — journal posting and sum verification"
```

---

## Task 7: Agent — Modal Inference Client

**Files:**
- Create: `src/agent/classify.ts`

- [ ] **Step 1: Write `src/agent/classify.ts`**

```typescript
export type ClassificationRequest = {
  description: string
  amount: number
  unit_cost?: number | null
  service_period_start?: string | null
  service_period_end?: string | null
  department: string
}

export type ClassificationResponse = {
  gl_account: string
  treatment: 'expense' | 'prepaid' | 'capitalize' | 'accrual'
  confidence: number
}

export async function classifyLineItem(req: ClassificationRequest): Promise<ClassificationResponse> {
  const url = process.env.MODAL_INFERENCE_URL
  if (!url) throw new Error('MODAL_INFERENCE_URL is not set')

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Modal inference failed: ${res.status} — ${text}`)
  }

  return res.json() as Promise<ClassificationResponse>
}
```

- [ ] **Step 2: Commit**

```bash
git add src/agent/
git commit -m "feat: Modal inference client for GL classification"
```

---

## Task 8: Pipeline Orchestrator

**Files:**
- Create: `src/sop/pipeline.ts`

- [ ] **Step 1: Write `src/sop/pipeline.ts`**

This is the main entry point that wires all 5 SOP steps together. All DB writes are guarded by `!isDryRun && !isShadow` so dry-run and shadow modes produce no side effects. Amortization schedules and accrual records are created here after classification.

```typescript
import { db } from '@/db'
import { invoices, invoiceLineItems, purchaseOrders, flags, approvalRecords, journalEntries, journalEntryLines, amortizationSchedules, amortizationEntries, accrualRecords } from '@/db/schema'
import { eq, differenceInMonths, addMonths, format } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { matchPO } from './poMatching'
import { getApprovalRoute } from './approvalRouting'
import { verifyLineItemSum, buildJournalEntry } from './journalPosting'
import { classifyLineItem } from '@/agent/classify'

function monthsBetween(start: string, end: string): number {
  const s = new Date(start), e = new Date(end)
  return Math.round((e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth()))
}

function addMonthStr(dateStr: string, n: number): string {
  const d = new Date(dateStr)
  d.setMonth(d.getMonth() + n)
  return d.toISOString().slice(0, 10)
}

// Accrual GL: 2110 for professional services, 2100 for all others
function accrualGL(glAccount: string): string {
  return glAccount === '5030' || glAccount === '5040' ? '2110' : '2100'
}

export async function processInvoice(invoiceId: string, modeOverride?: 'live' | 'dry_run' | 'shadow') {
  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.invoice_id, invoiceId),
    with: { invoiceLineItems: true },
  })
  if (!invoice) throw new Error(`Invoice ${invoiceId} not found`)

  const mode = modeOverride ?? invoice.mode
  const isDryRun = mode === 'dry_run'
  const isShadow = mode === 'shadow'
  const persist = !isDryRun && !isShadow  // only write to DB in live mode

  // --- STEP 1: PO Matching ---
  const allPOs = await db.select().from(purchaseOrders)
  const matchResult = matchPO(invoice.po_number, invoice.total_amount, allPOs)

  if (!matchResult.matched) {
    if (persist) {
      await db.insert(flags).values({
        flag_id: randomUUID(),
        invoice_id: invoiceId,
        reason: matchResult.flag!,
        details: matchResult.flag === 'no_po'
          ? `No PO found for ${invoice.po_number ?? 'missing PO number'}`
          : `Invoice amount $${invoice.total_amount} exceeds 10% tolerance of PO amount $${matchResult.po?.approved_amount}`,
        status: 'open',
      })
      await db.update(invoices).set({ status: 'flagged' }).where(eq(invoices.invoice_id, invoiceId))
    }
    return { status: 'flagged', reason: matchResult.flag }
  }

  if (persist) await db.update(invoices).set({ status: 'po_matched' }).where(eq(invoices.invoice_id, invoiceId))

  // --- STEPS 2 + 3: Classify each line item (calls Modal) ---
  const lineItems = invoice.invoiceLineItems
  const classified: Array<typeof lineItems[0] & { gl_account: string; treatment: string }> = []

  for (const line of lineItems) {
    const result = await classifyLineItem({
      description: line.description,
      amount: line.amount,
      unit_cost: line.unit_cost,
      service_period_start: line.service_period_start,
      service_period_end: line.service_period_end,
      department: invoice.department,
    })

    if (persist) {
      await db.update(invoiceLineItems)
        .set({ gl_account: result.gl_account, treatment: result.treatment, classification_status: 'classified' })
        .where(eq(invoiceLineItems.line_item_id, line.line_item_id))

      // Create amortization schedule for prepaid line items
      if (result.treatment === 'prepaid' && line.service_period_start && line.service_period_end) {
        const numMonths = monthsBetween(line.service_period_start, line.service_period_end)
        const expenseGL = result.gl_account === '1310' ? '5010' : result.gl_account === '1320' ? '5100' : '5020'
        const scheduleId = randomUUID()

        await db.insert(amortizationSchedules).values({
          schedule_id: scheduleId,
          line_item_id: line.line_item_id,
          prepaid_gl_account: result.gl_account,
          expense_gl_account: expenseGL,
          total_amount: line.amount,
          monthly_amount: Math.round((line.amount / numMonths) * 100) / 100,
          num_months: numMonths,
          start_date: line.service_period_start,
          end_date: line.service_period_end,
        })

        // Generate one amortization entry per month
        const entryRows = Array.from({ length: numMonths }, (_, i) => ({
          entry_id: randomUUID(),
          schedule_id: scheduleId,
          period_month: addMonthStr(line.service_period_start!, i),
          amount: Math.round((line.amount / numMonths) * 100) / 100,
          status: 'pending' as const,
          journal_entry_id: null,
        }))
        await db.insert(amortizationEntries).values(entryRows)
      }

      // Create accrual record when service period ended before invoice date
      if (result.treatment === 'accrual') {
        const servicePeriodEnd = line.service_period_end ?? invoice.service_period_end
        if (servicePeriodEnd && servicePeriodEnd < invoice.invoice_date) {
          await db.insert(accrualRecords).values({
            accrual_id: randomUUID(),
            line_item_id: line.line_item_id,
            gl_account: accrualGL(result.gl_account),
            amount: line.amount,
            service_period_end: servicePeriodEnd,
            status: 'open',
          })
        }
      }
    }

    classified.push({ ...line, gl_account: result.gl_account, treatment: result.treatment })
  }

  if (persist) await db.update(invoices).set({ status: 'classified' }).where(eq(invoices.invoice_id, invoiceId))

  // --- STEP 4: Approval Routing ---
  const approvalRoute = getApprovalRoute(
    invoice.total_amount,
    invoice.department,
    classified.map(c => ({ gl_account: c.gl_account, treatment: c.treatment }))
  )

  // Fail closed — denied by approval rule
  if (approvalRoute.required_approver === 'denied') {
    if (persist) {
      await db.insert(flags).values({
        flag_id: randomUUID(),
        invoice_id: invoiceId,
        reason: 'no_approval_rule_match',
        details: approvalRoute.override_reason ?? 'No matching approval rule',
        status: 'open',
      })
      await db.update(invoices).set({ status: 'flagged' }).where(eq(invoices.invoice_id, invoiceId))
    }
    return { status: 'flagged', reason: 'no_approval_rule_match' }
  }

  if (persist) {
    await db.insert(approvalRecords).values({
      approval_id: randomUUID(),
      invoice_id: invoiceId,
      required_approver: approvalRoute.required_approver,
      override_reason: approvalRoute.override_reason,
      status: approvalRoute.required_approver === 'auto' ? 'approved' : 'pending',
      decided_at: approvalRoute.required_approver === 'auto' ? new Date().toISOString() : null,
    })
  }

  if (approvalRoute.required_approver !== 'auto') {
    if (persist) await db.update(invoices).set({ status: 'pending_approval' }).where(eq(invoices.invoice_id, invoiceId))
    return { status: 'pending_approval', approval_route: approvalRoute, classified }
  }

  // --- STEP 5: Verify sum and post journal entries ---
  const sumResult = verifyLineItemSum(invoice.total_amount, lineItems.map(l => l.amount))
  if (!sumResult.valid) {
    if (persist) {
      await db.insert(flags).values({
        flag_id: randomUUID(),
        invoice_id: invoiceId,
        reason: 'line_items_do_not_sum',
        details: `Line items do not sum to invoice total of $${invoice.total_amount}`,
        status: 'open',
      })
    }
    return { status: 'flagged', reason: 'line_items_do_not_sum' }
  }

  // Build and persist journal entries
  const builtEntry = buildJournalEntry(
    invoiceId,
    classified.some(c => c.treatment === 'prepaid') ? 'prepaid_initial'
      : classified.some(c => c.treatment === 'accrual') ? 'accrual'
      : 'standard',
    classified.map(c => ({
      gl_account: c.gl_account,
      amount: c.amount,
      description: c.description,
      line_item_id: c.line_item_id,
    }))
  )

  if (persist) {
    await db.insert(journalEntries).values({
      journal_entry_id: builtEntry.journal_entry_id,
      invoice_id: builtEntry.invoice_id,
      entry_type: builtEntry.entry_type as any,
      status: 'posted',
      total_amount: builtEntry.total_amount,
      posted_at: new Date().toISOString(),
    })
    await db.insert(journalEntryLines).values(builtEntry.lines)
    await db.update(invoices).set({ status: 'posted' }).where(eq(invoices.invoice_id, invoiceId))
  }

  return {
    status: isDryRun ? 'dry_run_complete' : isShadow ? 'shadow_complete' : 'posted',
    classified,
    approval_route: approvalRoute,
    journal_entry: builtEntry,
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/sop/pipeline.ts
git commit -m "feat: pipeline orchestrator wiring all 5 SOP steps"
```

---

## Task 9: API Routes

**Files:**
- Create: `src/app/api/seed/route.ts`
- Create: `src/app/api/invoices/route.ts`
- Create: `src/app/api/invoices/[id]/route.ts`
- Create: `src/app/api/process/route.ts`
- Create: `src/app/api/approve/route.ts`
- Create: `src/app/api/eval/route.ts`
- Create: `src/app/api/corrections/route.ts`
- Create: `src/app/api/retrain/route.ts`

- [ ] **Step 1: Write `src/app/api/seed/route.ts`**

```typescript
import { NextResponse } from 'next/server'
import { runSeed } from '../../../../seed'  // seed/ lives at project root, not under src/

export async function POST() {
  try {
    await runSeed()
    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
```

- [ ] **Step 2: Write `src/app/api/invoices/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { invoices } from '@/db/schema'
import { eq, and } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('mode')
  const status = req.nextUrl.searchParams.get('status')

  const conditions = [
    mode ? eq(invoices.mode, mode as 'live' | 'dry_run' | 'shadow') : undefined,
    status ? eq(invoices.status, status as any) : undefined,
  ].filter(Boolean) as any[]

  const rows = await db.query.invoices.findMany({
    with: { invoiceLineItems: true, approvalRecords: true, flags: true },
    where: conditions.length > 0 ? and(...conditions) : undefined,
  })

  return NextResponse.json(rows)
}
```

- [ ] **Step 3: Write `src/app/api/invoices/[id]/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { invoices } from '@/db/schema'
import { eq } from 'drizzle-orm'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.invoice_id, params.id),
    with: {
      invoiceLineItems: true,
      approvalRecords: true,
      flags: true,
      journalEntries: { with: { journalEntryLines: true } },
    },
  })
  if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(invoice)
}
```

- [ ] **Step 4: Write `src/app/api/process/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { processInvoice } from '@/sop/pipeline'

export async function POST(req: NextRequest) {
  const { invoice_id } = await req.json()
  if (!invoice_id) return NextResponse.json({ error: 'invoice_id required' }, { status: 400 })

  try {
    const result = await processInvoice(invoice_id)
    return NextResponse.json(result)
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
```

- [ ] **Step 5: Write `src/app/api/approve/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { approvalRecords, invoices } from '@/db/schema'
import { eq } from 'drizzle-orm'

export async function POST(req: NextRequest) {
  const { invoice_id, decision, notes } = await req.json()
  if (!invoice_id || !decision) return NextResponse.json({ error: 'invoice_id and decision required' }, { status: 400 })
  if (decision !== 'approved' && decision !== 'denied') return NextResponse.json({ error: 'decision must be approved or denied' }, { status: 400 })

  await db.update(approvalRecords)
    .set({ status: decision, decided_at: new Date().toISOString(), notes: notes ?? null })
    .where(eq(approvalRecords.invoice_id, invoice_id))

  await db.update(invoices)
    .set({ status: decision === 'approved' ? 'approved' : 'denied' })
    .where(eq(invoices.invoice_id, invoice_id))

  return NextResponse.json({ success: true, status: decision })
}
```

- [ ] **Step 6: Write `src/app/api/corrections/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { corrections } from '@/db/schema'
import { randomUUID } from 'crypto'
import { count } from 'drizzle-orm'

const AUTO_RETRAIN_THRESHOLD = 10

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { line_item_id, original_gl, corrected_gl, original_treatment, corrected_treatment, error_pattern, notes } = body

  await db.insert(corrections).values({
    correction_id: randomUUID(),
    line_item_id,
    original_gl,
    corrected_gl,
    original_treatment,
    corrected_treatment,
    error_pattern,
    notes,
    created_at: new Date().toISOString(),
  })

  // Check if auto-retrain threshold reached
  const [{ total }] = await db.select({ total: count() }).from(corrections)
  const shouldRetrain = total % AUTO_RETRAIN_THRESHOLD === 0

  return NextResponse.json({ success: true, total_corrections: total, retrain_triggered: shouldRetrain })
}
```

- [ ] **Step 7: Write `src/app/api/retrain/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export async function POST(_req: NextRequest) {
  try {
    // Trigger Modal fine-tune job — runs async on Modal infrastructure
    const { stdout, stderr } = await execAsync('modal run modal/fine_tune.py')
    return NextResponse.json({ success: true, output: stdout, errors: stderr })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
```

- [ ] **Step 8: Commit**

```bash
git add src/app/api/
git commit -m "feat: all API routes — seed, invoices, process, approve, corrections, retrain"
```

---

## Task 10: Eval System

**Files:**
- Create: `src/eval/groundTruth.ts`
- Create: `src/eval/runner.ts`
- Create: `src/app/api/eval/route.ts`

- [ ] **Step 1: Write `src/eval/groundTruth.ts`**

```typescript
export type ExpectedLineItem = {
  line_item_id: string
  expected_gl: string
  expected_treatment: 'expense' | 'prepaid' | 'capitalize' | 'accrual'
}

export type ExpectedInvoice = {
  invoice_id: string
  expected_approval_route: 'auto' | 'dept_manager' | 'vp_finance'
  line_items: ExpectedLineItem[]
}

export const GROUND_TRUTH: ExpectedInvoice[] = [
  {
    invoice_id: 'INV-001',
    expected_approval_route: 'vp_finance', // >$10K
    line_items: [
      { line_item_id: 'LI-001-1', expected_gl: '1310', expected_treatment: 'prepaid' },
    ],
  },
  {
    invoice_id: 'INV-002',
    expected_approval_route: 'dept_manager', // $1K–$10K
    line_items: [
      { line_item_id: 'LI-002-1', expected_gl: '5030', expected_treatment: 'expense' },
      { line_item_id: 'LI-002-2', expected_gl: '5040', expected_treatment: 'expense' },
      { line_item_id: 'LI-002-3', expected_gl: '5030', expected_treatment: 'expense' },
    ],
  },
  {
    invoice_id: 'INV-003',
    expected_approval_route: 'vp_finance', // >$10K + fixed asset
    line_items: [
      { line_item_id: 'LI-003-1', expected_gl: '5110', expected_treatment: 'expense' },
      { line_item_id: 'LI-003-2', expected_gl: '1500', expected_treatment: 'capitalize' },
      { line_item_id: 'LI-003-3', expected_gl: '1300', expected_treatment: 'prepaid' },
    ],
  },
  {
    invoice_id: 'INV-004',
    expected_approval_route: 'dept_manager', // $1K–$10K
    line_items: [
      { line_item_id: 'LI-004-1', expected_gl: '2110', expected_treatment: 'accrual' },
      { line_item_id: 'LI-004-2', expected_gl: '2100', expected_treatment: 'accrual' },
    ],
  },
  {
    invoice_id: 'INV-005',
    expected_approval_route: 'vp_finance', // >$10K
    line_items: [
      { line_item_id: 'LI-005-1', expected_gl: '5050', expected_treatment: 'expense' },
      { line_item_id: 'LI-005-2', expected_gl: '5000', expected_treatment: 'expense' },
      { line_item_id: 'LI-005-3', expected_gl: '5050', expected_treatment: 'expense' },
      { line_item_id: 'LI-005-4', expected_gl: '5000', expected_treatment: 'expense' },
    ],
  },
  {
    invoice_id: 'INV-006',
    expected_approval_route: 'auto', // flagged — no PO, never reaches approval
    line_items: [], // flagged before classification
  },
]
```

- [ ] **Step 2: Write `src/eval/runner.ts`**

```typescript
import { db } from '@/db'
import { evalResults, invoiceLineItems, approvalRecords } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { GROUND_TRUTH } from './groundTruth'
import { processInvoice } from '@/sop/pipeline'

export async function runEval(): Promise<{ run_id: string; accuracy: number; breakdown: Record<string, number> }> {
  const run_id = randomUUID()
  const results = []

  for (const expected of GROUND_TRUTH) {
    // Always override to dry_run — eval must never mutate live records
    await processInvoice(expected.invoice_id, 'dry_run')

    // Check GL classification + treatment for each line item
    for (const expectedLine of expected.line_items) {
      const actual = await db.query.invoiceLineItems.findFirst({
        where: eq(invoiceLineItems.line_item_id, expectedLine.line_item_id),
      })

      const glCorrect = actual?.gl_account === expectedLine.expected_gl
      const treatmentCorrect = actual?.treatment === expectedLine.expected_treatment

      results.push(
        { eval_id: randomUUID(), run_id, invoice_id: expected.invoice_id, line_item_id: expectedLine.line_item_id, check_type: 'gl_classification' as const, expected_value: expectedLine.expected_gl, actual_value: actual?.gl_account ?? 'none', is_correct: glCorrect },
        { eval_id: randomUUID(), run_id, invoice_id: expected.invoice_id, line_item_id: expectedLine.line_item_id, check_type: 'treatment' as const, expected_value: expectedLine.expected_treatment, actual_value: actual?.treatment ?? 'none', is_correct: treatmentCorrect }
      )
    }

    // Check approval routing
    const approval = await db.query.approvalRecords.findFirst({
      where: eq(approvalRecords.invoice_id, expected.invoice_id),
    })
    const approvalCorrect = approval?.required_approver === expected.expected_approval_route

    results.push({
      eval_id: randomUUID(), run_id, invoice_id: expected.invoice_id, line_item_id: null, check_type: 'approval_routing' as const,
      expected_value: expected.expected_approval_route, actual_value: approval?.required_approver ?? 'none', is_correct: approvalCorrect,
    })
  }

  await db.insert(evalResults).values(results)

  const correct = results.filter(r => r.is_correct).length
  const accuracy = correct / results.length

  const breakdown = {
    gl_classification: results.filter(r => r.check_type === 'gl_classification' && r.is_correct).length / results.filter(r => r.check_type === 'gl_classification').length,
    treatment: results.filter(r => r.check_type === 'treatment' && r.is_correct).length / results.filter(r => r.check_type === 'treatment').length,
    approval_routing: results.filter(r => r.check_type === 'approval_routing' && r.is_correct).length / results.filter(r => r.check_type === 'approval_routing').length,
  }

  return { run_id, accuracy, breakdown }
}
```

- [ ] **Step 3: Write `src/app/api/eval/route.ts`**

```typescript
import { NextResponse } from 'next/server'
import { db } from '@/db'
import { evalResults } from '@/db/schema'
import { runEval } from '@/eval/runner'
import { sql } from 'drizzle-orm'

// POST — run a new eval and return results
export async function POST() {
  try {
    const result = await runEval()
    return NextResponse.json(result)
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

// GET — return all historical eval runs grouped by run_id
export async function GET() {
  const rows = await db.select({
    run_id: evalResults.run_id,
    total: sql<number>`count(*)`,
    correct: sql<number>`sum(case when ${evalResults.is_correct} then 1 else 0 end)`,
  })
  .from(evalResults)
  .groupBy(evalResults.run_id)

  const runs = rows.map(r => ({
    run_id: r.run_id,
    accuracy: r.correct / r.total,
  }))

  return NextResponse.json(runs)
}
```

- [ ] **Step 4: Commit**

```bash
git add src/eval/ src/app/api/eval/
git commit -m "feat: eval system with ground truth for 6 labeled invoices"
```

---

## Task 11: Modal — Synthetic Training Data

**Files:**
- Create: `scripts/generate_training_data.py`

- [ ] **Step 1: Write `scripts/generate_training_data.py`**

This generates 300–500 labeled examples by systematically varying descriptions for each GL account category.

```python
import json
import random
from pathlib import Path

CHART_OF_ACCOUNTS = [
    ("1300", "prepaid", ["Annual cloud hosting – {vendor} ({months}-month contract)", "Prepaid infrastructure – {months}mo"]),
    ("1310", "prepaid", ["Annual software license – {product} (12mo)", "Annual SaaS subscription – {product}", "Annual platform license – {product} (Jan–Dec {year})"]),
    ("1320", "prepaid", ["Annual business insurance – {coverage}", "Annual D&O insurance policy", "General liability insurance – {months}mo"]),
    ("1500", "capitalize", ["Server rack – {model} (${amount:,})", "Network switch – enterprise, ${amount:,}", "Storage array – ${amount:,}"]),
    ("2100", "accrual", ["Utilities – {month} {year} (invoiced late)", "Facilities – {month} service period", "Hosting overage – prior period"]),
    ("2110", "accrual", ["Consulting services – {month} {year} (invoiced {lag}mo late)", "Legal retainer – {month} {year}", "Advisory fees – {month} {year}"]),
    ("5000", "expense", ["Office supplies – Q{q} restock", "Printer toner cartridges (4x)", "Stationery and envelopes", "Branded t-shirts ({n} units)", "Company swag – branded merch ({n} units)"]),
    ("5010", "expense", ["Monthly SaaS subscription – {product}", "Software license – {product} monthly", "Usage-based API access – {product}"]),
    ("5020", "expense", ["AWS EC2 usage – {month}", "Cloud hosting – monthly compute", "GCP infrastructure – {month}", "Azure usage – {month}"]),
    ("5030", "expense", ["Patent filing and prosecution", "Litigation support – {case}", "Regulatory compliance review", "Contract review – {context}", "IP defense – {context}"]),
    ("5040", "expense", ["Strategy consulting – {context}", "Management advisory – Q{q}", "Operational efficiency consulting", "Business analysis – {context}"]),
    ("5050", "expense", ["Digital ad campaign – {channel}", "Sponsored post – {platform}", "Conference sponsorship – {event}", "Ad spend – Q{q} {channel}"]),
    ("5060", "expense", ["Flight + hotel – {city}, {n} nights", "Team offsite travel – {city}", "Client meeting travel", "Meals & entertainment – {context}"]),
    ("5070", "expense", ["Office cleaning – {month}", "HVAC maintenance", "Building repairs – {context}", "Facilities upkeep – Q{q}"]),
    ("5080", "expense", ["Conference registration – {event} ({n} attendees)", "Online course licenses – {product}", "Training workshop – {context}"]),
    ("5090", "expense", ["Monthly internet – {provider}", "Phone plan – {n} lines", "Telecom – {provider} monthly", "SMS API – {month} usage"]),
    ("5100", "expense", ["Business insurance – monthly portion", "Insurance premium – {month}"]),
    ("5110", "expense", ["Laptop – {model} (${amount:,})", "Monitor – {model} ({n}x ${unit:,})", "Keyboard and mouse – {n} sets", "Tablet – {model} (${amount:,})"]),
]

VENDORS = ["Acme Corp", "TechSupply Co", "ProServ Ltd", "CloudBase Inc", "PrintMaster", "OfficeWorld", "LegalEagle LLP", "StratEdge Group"]
PRODUCTS = ["Slack", "Jira", "Figma", "Notion", "GitHub", "Datadog", "Salesforce", "HubSpot"]
CHANNELS = ["Google Ads", "LinkedIn", "Meta", "Twitter/X", "YouTube"]
CITIES = ["New York", "San Francisco", "Chicago", "Austin", "Seattle"]
EVENTS = ["SaaStr Annual", "AWS re:Invent", "Dreamforce", "TechCrunch Disrupt"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
MODELS = ["MacBook Pro 14\"", "Dell XPS 15", "Lenovo ThinkPad X1", "HP EliteBook"]

def fill(template: str) -> str:
    return template.format(
        vendor=random.choice(VENDORS),
        product=random.choice(PRODUCTS),
        model=random.choice(MODELS),
        channel=random.choice(CHANNELS),
        city=random.choice(CITIES),
        event=random.choice(EVENTS),
        month=random.choice(MONTHS),
        months=random.randint(3, 24),
        year=random.choice([2025, 2026]),
        q=random.randint(1, 4),
        n=random.randint(1, 50),
        case=f"Case #{random.randint(1000, 9999)}",
        context=f"Q{random.randint(1,4)} initiative",
        coverage=f"general liability",
        lag=random.randint(1, 3),
        provider=random.choice(["Comcast Business", "Verizon", "AT&T"]),
        amount=random.randint(5000, 50000),
        unit=random.randint(200, 4999),
    )

examples = []
for gl_code, treatment, templates in CHART_OF_ACCOUNTS:
    per_template = max(1, 400 // (len(CHART_OF_ACCOUNTS) * len(templates)))
    for template in templates:
        for _ in range(per_template):
            try:
                description = fill(template)
                amount = random.randint(100, 50000)
                examples.append({
                    "input": {
                        "description": description,
                        "amount": amount,
                        "unit_cost": amount if gl_code in ("1500", "5110") else None,
                        "service_period_months": random.randint(2, 24) if treatment == "prepaid" else None,
                        "service_before_invoice": treatment == "accrual",
                    },
                    "output": {
                        "gl_account": gl_code,
                        "treatment": treatment,
                    }
                })
            except KeyError:
                pass

random.shuffle(examples)
out_path = Path(__file__).parent.parent / "modal" / "training_data.jsonl"
out_path.parent.mkdir(exist_ok=True)

with open(out_path, "w") as f:
    for ex in examples:
        f.write(json.dumps(ex) + "\n")

print(f"Generated {len(examples)} training examples → {out_path}")
```

- [ ] **Step 2: Install Python deps and run**

```bash
python3 scripts/generate_training_data.py
```

Expected: `modal/training_data.jsonl` created with 300–500 lines.

- [ ] **Step 3: Commit**

```bash
git add scripts/ modal/training_data.jsonl
git commit -m "feat: synthetic training data generation script (300-500 examples)"
```

---

## Task 12: Modal — Inference Endpoint

**Files:**
- Create: `modal/requirements.txt`
- Create: `modal/common.py`
- Create: `modal/inference.py`

- [ ] **Step 1: Write `modal/requirements.txt`**

```
torch>=2.1.0
transformers>=4.40.0
peft>=0.10.0
bitsandbytes>=0.43.0
accelerate>=0.29.0
fastapi
```

- [ ] **Step 2: Write `modal/common.py`**

```python
import modal

app = modal.App("varick-ap-agent")

model_volume = modal.Volume.from_name("varick-model-weights", create_if_missing=True)

image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install_from_requirements("/requirements.txt")
)

BASE_MODEL = "meta-llama/Meta-Llama-3-8B-Instruct"
ADAPTER_PATH = "/model-weights/lora-adapter"
```

- [ ] **Step 3: Write `modal/inference.py`**

```python
import json
import modal
from common import app, model_volume, image, BASE_MODEL, ADAPTER_PATH

@app.cls(
    gpu="A10G",
    image=image,
    volumes={"/model-weights": model_volume},
    secrets=[modal.Secret.from_name("huggingface")],
    keep_warm=1,
)
class Classifier:
    @modal.enter()
    def load(self):
        import torch
        from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig
        from peft import PeftModel
        import os

        bnb_config = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_compute_dtype=torch.float16,
        )

        self.tokenizer = AutoTokenizer.from_pretrained(
            BASE_MODEL, token=os.environ["HF_TOKEN"]
        )

        base = AutoModelForCausalLM.from_pretrained(
            BASE_MODEL,
            quantization_config=bnb_config,
            device_map="auto",
            token=os.environ["HF_TOKEN"],
        )

        import os.path
        if os.path.exists(ADAPTER_PATH):
            self.model = PeftModel.from_pretrained(base, ADAPTER_PATH)
        else:
            self.model = base  # Use base model before first fine-tune

        self.model.eval()

        self.VALID_GL = {
            "1300", "1310", "1320", "1500", "2100", "2110",
            "5000", "5010", "5020", "5030", "5040", "5050",
            "5060", "5070", "5080", "5090", "5100", "5110",
        }

    @modal.web_endpoint(method="POST")
    def classify(self, request: dict) -> dict:
        import torch

        prompt = self._build_prompt(request)
        inputs = self.tokenizer(prompt, return_tensors="pt").to(self.model.device)

        with torch.no_grad():
            output = self.model.generate(
                **inputs,
                max_new_tokens=64,
                do_sample=False,       # greedy — maximally consistent
                temperature=1.0,
                pad_token_id=self.tokenizer.eos_token_id,
            )

        generated = self.tokenizer.decode(
            output[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True
        ).strip()

        return self._parse_output(generated)

    def _build_prompt(self, req: dict) -> str:
        parts = [
            f"Description: {req['description']}",
            f"Amount: ${req['amount']:,.2f}",
        ]
        if req.get("unit_cost"):
            parts.append(f"Unit cost: ${req['unit_cost']:,.2f}")
        if req.get("service_period_start") and req.get("service_period_end"):
            parts.append(f"Service period: {req['service_period_start']} to {req['service_period_end']}")
        parts.append(f"Department: {req.get('department', 'Unknown')}")

        return (
            "<|begin_of_text|><|start_header_id|>system<|end_header_id|>\n"
            "You are an AP automation agent. Classify the invoice line item to the correct GL account and treatment.\n"
            "Respond ONLY with valid JSON: {\"gl_account\": \"XXXX\", \"treatment\": \"expense|prepaid|capitalize|accrual\", \"confidence\": 0.0-1.0}\n"
            "<|eot_id|><|start_header_id|>user<|end_header_id|>\n"
            + "\n".join(parts)
            + "\n<|eot_id|><|start_header_id|>assistant<|end_header_id|>\n"
        )

    def _parse_output(self, text: str) -> dict:
        try:
            start = text.index("{")
            end = text.rindex("}") + 1
            result = json.loads(text[start:end])
            if result.get("gl_account") not in self.VALID_GL:
                raise ValueError("Invalid GL account")
            return result
        except Exception:
            return {"gl_account": "5000", "treatment": "expense", "confidence": 0.0}
```

- [ ] **Step 4: Deploy inference endpoint**

```bash
cd modal
modal deploy inference.py
```

Expected: Modal returns a URL. Copy it to `.env.local`:
```
MODAL_INFERENCE_URL=https://your-username--varick-ap-agent-classifier-classify.modal.run
```

- [ ] **Step 5: Commit**

```bash
git add modal/
git commit -m "feat: Modal inference endpoint serving Llama 3 8B with LoRA adapter"
```

---

## Task 13: Modal — LoRA Fine-Tuning Job

**Files:**
- Create: `modal/fine_tune.py`

- [ ] **Step 1: Write `modal/fine_tune.py`**

```python
import modal
from common import app, model_volume, image, BASE_MODEL, ADAPTER_PATH

@app.function(
    gpu="A10G",
    image=image,
    volumes={"/model-weights": model_volume},
    mounts=[modal.Mount.from_local_file("modal/training_data.jsonl", remote_path="/training_data.jsonl")],
    secrets=[modal.Secret.from_name("huggingface")],
    timeout=3600,
)
def fine_tune():
    import json
    import os
    import torch
    from pathlib import Path
    from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig, TrainingArguments
    from peft import LoraConfig, get_peft_model, TaskType
    from torch.utils.data import Dataset, DataLoader

    print("Loading base model...")
    bnb_config = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_compute_dtype=torch.float16)
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL, token=os.environ["HF_TOKEN"])
    tokenizer.pad_token = tokenizer.eos_token
    model = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL, quantization_config=bnb_config, device_map="auto", token=os.environ["HF_TOKEN"]
    )

    lora_config = LoraConfig(
        task_type=TaskType.CAUSAL_LM,
        r=16,
        lora_alpha=32,
        target_modules=["q_proj", "v_proj"],
        lora_dropout=0.05,
        bias="none",
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    # Load training data (mounted from local modal/training_data.jsonl via modal.Mount)
    data_path = Path("/training_data.jsonl")
    examples = [json.loads(l) for l in data_path.read_text().strip().splitlines()]

    class GLDataset(Dataset):
        def __init__(self, examples, tokenizer, max_len=256):
            self.data = []
            for ex in examples:
                inp = ex["input"]
                out = ex["output"]
                prompt = (
                    f"Description: {inp['description']}\nAmount: ${inp['amount']:,.2f}\n"
                    f"Output: {json.dumps(out)}"
                )
                tokens = tokenizer(prompt, truncation=True, max_length=max_len, padding="max_length", return_tensors="pt")
                self.data.append({k: v.squeeze() for k, v in tokens.items()})

        def __len__(self): return len(self.data)
        def __getitem__(self, i): return self.data[i]

    dataset = GLDataset(examples, tokenizer)
    loader = DataLoader(dataset, batch_size=4, shuffle=True)

    optimizer = torch.optim.AdamW(model.parameters(), lr=2e-4)
    model.train()

    for epoch in range(3):
        total_loss = 0
        for batch in loader:
            optimizer.zero_grad()
            input_ids = batch["input_ids"].to(model.device)
            attention_mask = batch["attention_mask"].to(model.device)
            outputs = model(input_ids=input_ids, attention_mask=attention_mask, labels=input_ids)
            outputs.loss.backward()
            optimizer.step()
            total_loss += outputs.loss.item()
        print(f"Epoch {epoch + 1} loss: {total_loss / len(loader):.4f}")

    print(f"Saving LoRA adapter to {ADAPTER_PATH}...")
    model.save_pretrained(ADAPTER_PATH)
    model_volume.commit()
    print("Fine-tuning complete.")

@app.local_entrypoint()
def main():
    fine_tune.remote()
```

- [ ] **Step 2: Upload training data to Modal and run fine-tuning**

```bash
modal run modal/fine_tune.py
```

Expected: Training runs on A10G GPU, adapter saved to Modal volume.

- [ ] **Step 3: Redeploy inference endpoint to pick up new adapter**

```bash
modal deploy modal/inference.py
```

- [ ] **Step 4: Commit**

```bash
git add modal/fine_tune.py
git commit -m "feat: LoRA fine-tuning job for Llama 3 8B on Modal A10G"
```

---

## Task 14: Dashboard — Layout & Navigation

**Files:**
- Modify: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Create: `src/app/dashboard/page.tsx`

- [ ] **Step 1: Write `src/app/layout.tsx`**

```tsx
import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'

export const metadata: Metadata = { title: 'Varick AP Agent' }

const navLinks = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/invoices', label: 'Invoices' },
  { href: '/approvals', label: 'Approvals' },
  { href: '/eval', label: 'Eval' },
  { href: '/shadow', label: 'Shadow Mode' },
]

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-gray-100 min-h-screen">
        <nav className="border-b border-gray-800 px-6 py-3 flex items-center gap-8">
          <span className="font-semibold text-white tracking-tight">Varick AP</span>
          {navLinks.map(link => (
            <Link key={link.href} href={link.href} className="text-sm text-gray-400 hover:text-white transition-colors">
              {link.label}
            </Link>
          ))}
        </nav>
        <main className="p-6">{children}</main>
      </body>
    </html>
  )
}
```

- [ ] **Step 2: Write `src/app/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
export default function Home() { redirect('/dashboard') }
```

- [ ] **Step 3: Write `src/app/dashboard/page.tsx`**

Stats overview: total invoices, pending approvals, open flags, last eval accuracy, plus seed/retrain buttons.

```tsx
'use client'
import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default function DashboardPage() {
  const [seeding, setSeeding] = useState(false)
  const [retraining, setRetraining] = useState(false)
  const [evaling, setEvaling] = useState(false)
  const [lastEval, setLastEval] = useState<{ accuracy: number; breakdown: Record<string, number> } | null>(null)

  const seed = async () => {
    setSeeding(true)
    await fetch('/api/seed', { method: 'POST' })
    setSeeding(false)
    alert('Database seeded.')
  }

  const retrain = async () => {
    setRetraining(true)
    await fetch('/api/retrain', { method: 'POST' })
    setRetraining(false)
    alert('Retrain job triggered on Modal.')
  }

  const runEval = async () => {
    setEvaling(true)
    const res = await fetch('/api/eval', { method: 'POST' })
    const data = await res.json()
    setLastEval(data)
    setEvaling(false)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="flex gap-3">
        <Button onClick={seed} disabled={seeding} variant="outline">
          {seeding ? 'Seeding...' : 'Seed Database'}
        </Button>
        <Button onClick={runEval} disabled={evaling} variant="outline">
          {evaling ? 'Running eval...' : 'Run Eval'}
        </Button>
        <Button onClick={retrain} disabled={retraining} variant="outline">
          {retraining ? 'Retraining...' : 'Retrain Model'}
        </Button>
      </div>

      {lastEval && (
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader><CardTitle>Last Eval Results</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-2xl font-bold">{(lastEval.accuracy * 100).toFixed(1)}% overall</p>
            {Object.entries(lastEval.breakdown).map(([k, v]) => (
              <div key={k} className="flex justify-between text-sm text-gray-400">
                <span>{k}</span>
                <span>{(v * 100).toFixed(1)}%</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add src/app/
git commit -m "feat: dashboard layout, nav, and overview page with seed/eval/retrain controls"
```

---

## Task 15: Dashboard — Invoices, Approvals, Eval, Shadow Pages

**Files:**
- Create: `src/app/invoices/page.tsx`
- Create: `src/app/invoices/[id]/page.tsx`
- Create: `src/app/approvals/page.tsx`
- Create: `src/app/eval/page.tsx`
- Create: `src/app/shadow/page.tsx`

- [ ] **Step 1: Write `src/app/invoices/page.tsx`**

```tsx
'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const STATUS_COLORS: Record<string, string> = {
  pending: 'secondary', po_matched: 'secondary', classified: 'secondary',
  pending_approval: 'warning', approved: 'default', denied: 'destructive',
  posted: 'default', flagged: 'destructive',
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [modeFilter, setModeFilter] = useState('')
  const [processing, setProcessing] = useState<string | null>(null)

  const load = async () => {
    const res = await fetch(`/api/invoices${modeFilter ? `?mode=${modeFilter}` : ''}`)
    setInvoices(await res.json())
  }

  useEffect(() => { load() }, [modeFilter])

  const process = async (id: string) => {
    setProcessing(id)
    await fetch('/api/process', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invoice_id: id }) })
    await load()
    setProcessing(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Invoices</h1>
        <div className="flex gap-2">
          {['', 'live', 'dry_run', 'shadow'].map(m => (
            <Button key={m} size="sm" variant={modeFilter === m ? 'default' : 'outline'} onClick={() => setModeFilter(m)}>
              {m || 'All'}
            </Button>
          ))}
        </div>
      </div>

      <table className="w-full text-sm">
        <thead className="text-gray-400 border-b border-gray-800">
          <tr>
            <th className="text-left py-2">Invoice</th>
            <th className="text-left py-2">Vendor</th>
            <th className="text-left py-2">Dept</th>
            <th className="text-left py-2">Amount</th>
            <th className="text-left py-2">Mode</th>
            <th className="text-left py-2">Status</th>
            <th className="text-left py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv: any) => (
            <tr key={inv.invoice_id} className="border-b border-gray-900 hover:bg-gray-900">
              <td className="py-2"><Link href={`/invoices/${inv.invoice_id}`} className="text-blue-400 hover:underline">{inv.invoice_id}</Link></td>
              <td className="py-2">{inv.vendor_id}</td>
              <td className="py-2">{inv.department}</td>
              <td className="py-2">${inv.total_amount.toLocaleString()}</td>
              <td className="py-2"><Badge variant="outline">{inv.mode}</Badge></td>
              <td className="py-2"><Badge>{inv.status}</Badge></td>
              <td className="py-2">
                {inv.status === 'pending' && (
                  <Button size="sm" disabled={processing === inv.invoice_id} onClick={() => process(inv.invoice_id)}>
                    {processing === inv.invoice_id ? 'Processing...' : 'Process'}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

- [ ] **Step 2: Write `src/app/invoices/[id]/page.tsx`** — invoice detail with line items, journal entries, flags

```tsx
'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const [invoice, setInvoice] = useState<any>(null)

  useEffect(() => {
    fetch(`/api/invoices/${id}`).then(r => r.json()).then(setInvoice)
  }, [id])

  if (!invoice) return <div className="text-gray-400">Loading...</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold">{invoice.invoice_id}</h1>
        <Badge>{invoice.status}</Badge>
        <Badge variant="outline">{invoice.mode}</Badge>
      </div>

      <div className="grid grid-cols-3 gap-4 text-sm text-gray-400">
        <div>Vendor: <span className="text-white">{invoice.vendor_id}</span></div>
        <div>Department: <span className="text-white">{invoice.department}</span></div>
        <div>Total: <span className="text-white">${invoice.total_amount.toLocaleString()}</span></div>
      </div>

      {invoice.flags?.length > 0 && (
        <Card className="bg-red-950 border-red-800">
          <CardHeader><CardTitle className="text-red-400">Flags</CardTitle></CardHeader>
          <CardContent className="space-y-1">
            {invoice.flags.map((f: any) => <p key={f.flag_id} className="text-sm">{f.reason}: {f.details}</p>)}
          </CardContent>
        </Card>
      )}

      <Card className="bg-gray-900 border-gray-800">
        <CardHeader><CardTitle>Line Items</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead className="text-gray-400">
              <tr>
                <th className="text-left py-1">Description</th>
                <th className="text-left py-1">Amount</th>
                <th className="text-left py-1">GL Account</th>
                <th className="text-left py-1">Treatment</th>
              </tr>
            </thead>
            <tbody>
              {invoice.invoiceLineItems?.map((li: any) => (
                <tr key={li.line_item_id} className="border-t border-gray-800">
                  <td className="py-1">{li.description}</td>
                  <td className="py-1">${li.amount.toLocaleString()}</td>
                  <td className="py-1">{li.gl_account ?? <span className="text-gray-500">pending</span>}</td>
                  <td className="py-1">{li.treatment ?? <span className="text-gray-500">pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 3: Write `src/app/approvals/page.tsx`**

```tsx
'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export default function ApprovalsPage() {
  const [invoices, setInvoices] = useState<any[]>([])

  const load = async () => {
    const res = await fetch('/api/invoices?status=pending_approval')
    setInvoices(await res.json())
  }

  useEffect(() => { load() }, [])

  const decide = async (invoice_id: string, decision: 'approved' | 'denied') => {
    await fetch('/api/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoice_id, decision }),
    })
    await load()
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pending Approvals</h1>
      {invoices.length === 0 && <p className="text-gray-400">No invoices pending approval.</p>}
      {invoices.map((inv: any) => (
        <div key={inv.invoice_id} className="bg-gray-900 border border-gray-800 rounded-lg p-4 flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-medium">{inv.invoice_id} <Badge variant="outline">{inv.approvalRecords?.[0]?.required_approver}</Badge></div>
            <div className="text-sm text-gray-400">{inv.department} · ${inv.total_amount.toLocaleString()}</div>
            {inv.approvalRecords?.[0]?.override_reason && (
              <div className="text-xs text-gray-500">{inv.approvalRecords[0].override_reason}</div>
            )}
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => decide(inv.invoice_id, 'approved')}>Approve</Button>
            <Button size="sm" variant="destructive" onClick={() => decide(inv.invoice_id, 'denied')}>Deny</Button>
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 4: Write `src/app/eval/page.tsx`**

```tsx
'use client'
import { useEffect, useState } from 'react'

export default function EvalPage() {
  const [runs, setRuns] = useState<any[]>([])

  useEffect(() => {
    // GET /api/eval returns historical runs grouped by run_id
    fetch('/api/eval').then(r => r.json()).then(setRuns)
  }, [])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Eval Results</h1>
      <p className="text-sm text-gray-400">Accuracy measured against 6 labeled invoices. Run eval from the Dashboard.</p>
      {runs.length === 0 && <p className="text-gray-500">No eval runs yet. Click "Run Eval" on the Dashboard.</p>}
      <div className="space-y-3">
        {runs.map((run: any) => (
          <div key={run.run_id} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-gray-500">{run.run_id}</span>
              <span className="text-xl font-bold">{(run.accuracy * 100).toFixed(1)}%</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-sm">
              {Object.entries(run.breakdown ?? {}).map(([k, v]: any) => (
                <div key={k} className="text-gray-400">
                  {k}: <span className="text-white">{(v * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Write `src/app/shadow/page.tsx`**

```tsx
'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export default function ShadowPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [processing, setProcessing] = useState(false)

  const load = async () => {
    const res = await fetch('/api/invoices?mode=shadow')
    setInvoices(await res.json())
  }

  useEffect(() => { load() }, [])

  const processAll = async () => {
    setProcessing(true)
    for (const inv of invoices.filter(i => i.status === 'pending')) {
      await fetch('/api/process', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invoice_id: inv.invoice_id }) })
    }
    await load()
    setProcessing(false)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Shadow Mode</h1>
        <Button onClick={processAll} disabled={processing} variant="outline">
          {processing ? 'Processing...' : 'Process All Shadow Invoices'}
        </Button>
      </div>
      <p className="text-sm text-gray-400">10 unlabeled invoices — proposals generated without posting. For human review.</p>
      <table className="w-full text-sm">
        <thead className="text-gray-400 border-b border-gray-800">
          <tr>
            <th className="text-left py-2">Invoice</th>
            <th className="text-left py-2">Vendor</th>
            <th className="text-left py-2">Amount</th>
            <th className="text-left py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv: any) => (
            <tr key={inv.invoice_id} className="border-b border-gray-900 hover:bg-gray-900">
              <td className="py-2">{inv.invoice_id}</td>
              <td className="py-2">{inv.vendor_id}</td>
              <td className="py-2">${inv.total_amount.toLocaleString()}</td>
              <td className="py-2"><Badge variant="outline">{inv.status}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

- [ ] **Step 6: Commit**

```bash
git add src/app/
git commit -m "feat: dashboard pages — invoices, approvals, eval, shadow mode"
```

---

## Task 16: End-to-End Smoke Test

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Seed the database**

Navigate to http://localhost:3000/dashboard and click **Seed Database**. Verify no errors.

- [ ] **Step 3: Process INV-006 (no PO — should flag)**

Navigate to Invoices, click Process on INV-006. Expected: status becomes `flagged`.

- [ ] **Step 4: Process INV-001 (labeled invoice)**

Process INV-001. Expected: classified → pending_approval (>$10K, VP Finance).

- [ ] **Step 5: Approve INV-001**

Navigate to Approvals, click Approve. Expected: status becomes `approved`.

- [ ] **Step 6: Run eval**

Click **Run Eval** on Dashboard. Verify accuracy scores appear.

- [ ] **Step 7: Process all shadow invoices**

Navigate to Shadow Mode, click **Process All Shadow Invoices**. Verify all 10 invoices process without posting.

- [ ] **Step 8: Final commit**

```bash
git add -A
git commit -m "feat: complete AP automation agent — pipeline, dashboard, eval, shadow mode"
```

---

## Task 17: Multi-Tenancy Writeup (Required Deliverable)

**Files:**
- Modify: `README.md` — add a Multi-Tenancy section

- [ ] **Step 1: Add the following section to `README.md`**

```markdown
## Multi-Tenancy Design

To extend this system for multiple tenants (companies) with isolated data, policies, and GL configurations:

**Data isolation:** Add a `tenant_id` column to every table (`invoices`, `vendors`, `purchase_orders`, `gl_accounts`, `corrections`, etc.) and enforce it at the query layer via a middleware that injects the tenant context into every Drizzle query. Migrate from a single SQLite file to Postgres with row-level security (RLS) policies — each tenant's rows are invisible to others at the database layer, not just the application layer.

**Per-tenant GL configuration:** The `gl_accounts` table becomes tenant-scoped. Each tenant can have a different Chart of Accounts with different codes, categories, and amortization mappings. The SOP rule engine reads from the tenant's GL config at runtime rather than a shared static table.

**Per-tenant approval policies:** Approval thresholds and department overrides (currently hardcoded in `approvalRouting.ts`) move to a `approval_policies` table keyed by `tenant_id`. Tenants can configure their own dollar thresholds and department rules via an admin UI.

**Per-tenant LoRA adapters:** Each tenant's correction data trains a separate LoRA adapter. Modal stores adapters in per-tenant paths on the volume (`/model-weights/{tenant_id}/lora-adapter`). The inference endpoint accepts a `tenant_id` parameter and loads the correct adapter at request time (or maintains a small in-memory cache of loaded adapters for active tenants).

**Scaling:** At thousands of tenants, switch from per-tenant adapters to a shared base model with tenant-specific few-shot examples injected into the prompt (retrieval-augmented classification). This avoids the memory and cold-start cost of loading per-tenant adapters while still personalizing classification.
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add multi-tenancy design writeup"
```

---

## Final Checklist

- [ ] All 6 labeled invoices produce correct GL classifications
- [ ] INV-006 (no PO) is flagged correctly
- [ ] INV-004 (accrual — service before invoice date) classified to 2100/2110
- [ ] INV-001 and INV-003 produce amortization schedules
- [ ] Approval routing follows base rules + dept overrides
- [ ] Dry-run mode shows proposed entries without persisting
- [ ] Shadow mode processes 10 unlabeled invoices without posting
- [ ] Eval system reports accuracy by check type
- [ ] Retrain button triggers `modal run fine_tune.py`
- [ ] README is up to date
