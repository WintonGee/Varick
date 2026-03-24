import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { invoices, invoiceLineItems, approvalRecords, flags, journalEntries, journalEntryLines } from '@/db/schema'
import { eq } from 'drizzle-orm'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const invoice = await db.select().from(invoices).where(eq(invoices.invoice_id, id)).then(r => r[0])
  if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const [lineItems, approvals, invoiceFlags, entries] = await Promise.all([
    db.select().from(invoiceLineItems).where(eq(invoiceLineItems.invoice_id, id)),
    db.select().from(approvalRecords).where(eq(approvalRecords.invoice_id, id)),
    db.select().from(flags).where(eq(flags.invoice_id, id)),
    db.select().from(journalEntries).where(eq(journalEntries.invoice_id, id)),
  ])

  const entryIds = entries.map(e => e.journal_entry_id)
  const lines = entryIds.length > 0
    ? await db.select().from(journalEntryLines).where(eq(journalEntryLines.journal_entry_id, entryIds[0]))
    : []

  return NextResponse.json({
    ...invoice,
    invoiceLineItems: lineItems,
    approvalRecords: approvals,
    flags: invoiceFlags,
    journalEntries: entries.map(e => ({ ...e, journalEntryLines: lines.filter(l => l.journal_entry_id === e.journal_entry_id) })),
  })
}
