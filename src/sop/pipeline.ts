import { db } from '@/db'
import { invoices, invoiceLineItems, purchaseOrders, flags, approvalRecords, journalEntries, journalEntryLines, amortizationSchedules, amortizationEntries, accrualRecords } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { matchPO } from './poMatching'
import { getApprovalRoute } from './approvalRouting'
import { verifyLineItemSum, buildJournalEntry } from './journalPosting'
import { classifyLineItem } from '@/agent/classify'
import { classifyByRules } from './classifyRules'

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
  const invoiceRows = await db.select().from(invoices).where(eq(invoices.invoice_id, invoiceId))
  const invoice = invoiceRows[0]
  if (!invoice) throw new Error(`Invoice ${invoiceId} not found`)

  const lineItems = await db.select().from(invoiceLineItems).where(eq(invoiceLineItems.invoice_id, invoiceId))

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

    // Fall back to deterministic rules if LLM returned default/error response
    if (result.confidence === 0) {
      const ruleResult = classifyByRules({
        description: line.description,
        amount: line.amount,
        unit_cost: line.unit_cost,
        service_period_start: line.service_period_start,
        service_period_end: line.service_period_end,
        department: invoice.department,
      })
      result.gl_account = ruleResult.gl_account
      result.treatment = ruleResult.treatment
      result.confidence = ruleResult.confidence
    }

    // Step 3: Accrual detection — if service period ended before invoice date, override to accrual
    const servicePeriodEnd = line.service_period_end ?? invoice.service_period_end
    if (servicePeriodEnd && servicePeriodEnd < invoice.invoice_date && result.treatment !== 'prepaid' && result.treatment !== 'capitalize') {
      result.gl_account = accrualGL(result.gl_account)
      result.treatment = 'accrual'
    }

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

  // Update status — shadow mode gets 'classified' so users can see progress
  if (persist || isShadow) await db.update(invoices).set({ status: 'classified' }).where(eq(invoices.invoice_id, invoiceId))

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
    await db.insert(journalEntryLines).values(
      builtEntry.lines.map(l => ({ ...l, journal_entry_id: builtEntry.journal_entry_id }))
    )
    await db.update(invoices).set({ status: 'posted' }).where(eq(invoices.invoice_id, invoiceId))
  }

  return {
    status: isDryRun ? 'dry_run_complete' : isShadow ? 'shadow_complete' : 'posted',
    classified,
    approval_route: approvalRoute,
    journal_entry: builtEntry,
  }
}
