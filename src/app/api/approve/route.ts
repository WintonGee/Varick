import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { approvalRecords, invoices, invoiceLineItems, journalEntries, journalEntryLines } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { verifyLineItemSum, buildJournalEntry } from '@/sop/journalPosting'

export async function POST(req: NextRequest) {
  const { invoice_id, decision, notes } = await req.json()
  if (!invoice_id || !decision) return NextResponse.json({ error: 'invoice_id and decision required' }, { status: 400 })
  if (decision !== 'approved' && decision !== 'denied') return NextResponse.json({ error: 'decision must be approved or denied' }, { status: 400 })

  await db.update(approvalRecords)
    .set({ status: decision, decided_at: new Date().toISOString(), notes: notes ?? null })
    .where(eq(approvalRecords.invoice_id, invoice_id))

  if (decision === 'denied') {
    await db.update(invoices).set({ status: 'denied' }).where(eq(invoices.invoice_id, invoice_id))
    return NextResponse.json({ success: true, status: 'denied' })
  }

  // Approved — complete the pipeline: verify sum and post journal entries
  const invoice = await db.select().from(invoices).where(eq(invoices.invoice_id, invoice_id)).then(r => r[0])
  const lineItems = await db.select().from(invoiceLineItems).where(eq(invoiceLineItems.invoice_id, invoice_id))

  const sumResult = verifyLineItemSum(invoice.total_amount, lineItems.map(l => l.amount))
  if (!sumResult.valid) {
    await db.update(invoices).set({ status: 'flagged' }).where(eq(invoices.invoice_id, invoice_id))
    return NextResponse.json({ success: false, error: 'line_items_do_not_sum' })
  }

  const entryType = lineItems.some(l => l.treatment === 'prepaid') ? 'prepaid_initial'
    : lineItems.some(l => l.treatment === 'accrual') ? 'accrual'
    : 'standard'

  const builtEntry = buildJournalEntry(
    invoice_id,
    entryType,
    lineItems.map(l => ({
      gl_account: l.gl_account ?? '5000',
      amount: l.amount,
      description: l.description,
      line_item_id: l.line_item_id,
    }))
  )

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
  await db.update(invoices).set({ status: 'posted' }).where(eq(invoices.invoice_id, invoice_id))

  return NextResponse.json({ success: true, status: 'posted', journal_entry_id: builtEntry.journal_entry_id })
}
