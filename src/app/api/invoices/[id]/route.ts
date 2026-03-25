import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { invoices, invoiceLineItems, approvalRecords, flags, journalEntries, journalEntryLines, vendors, purchaseOrders, amortizationSchedules, amortizationEntries, accrualRecords } from '@/db/schema'
import { eq, inArray } from 'drizzle-orm'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const invoice = await db.select().from(invoices).where(eq(invoices.invoice_id, id)).then(r => r[0])
  if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Get vendor name
  const vendor = await db.select().from(vendors).where(eq(vendors.vendor_id, invoice.vendor_id)).then(r => r[0])

  // Get PO details
  const po = invoice.po_number
    ? await db.select().from(purchaseOrders).where(eq(purchaseOrders.po_number, invoice.po_number)).then(r => r[0])
    : null

  const [lineItems, approvals, invoiceFlags, entries] = await Promise.all([
    db.select().from(invoiceLineItems).where(eq(invoiceLineItems.invoice_id, id)),
    db.select().from(approvalRecords).where(eq(approvalRecords.invoice_id, id)),
    db.select().from(flags).where(eq(flags.invoice_id, id)),
    db.select().from(journalEntries).where(eq(journalEntries.invoice_id, id)),
  ])

  // Get journal entry lines for ALL entries (not just the first one)
  const entryIds = entries.map(e => e.journal_entry_id)
  const allLines = entryIds.length > 0
    ? await db.select().from(journalEntryLines).where(inArray(journalEntryLines.journal_entry_id, entryIds))
    : []

  // Get amortization schedules and entries for line items
  const lineItemIds = lineItems.map(l => l.line_item_id)
  const schedules = lineItemIds.length > 0
    ? await db.select().from(amortizationSchedules).where(inArray(amortizationSchedules.line_item_id, lineItemIds))
    : []
  const scheduleIds = schedules.map(s => s.schedule_id)
  const amortEntries = scheduleIds.length > 0
    ? await db.select().from(amortizationEntries).where(inArray(amortizationEntries.schedule_id, scheduleIds))
    : []

  // Get accrual records for line items
  const accruals = lineItemIds.length > 0
    ? await db.select().from(accrualRecords).where(inArray(accrualRecords.line_item_id, lineItemIds))
    : []

  return NextResponse.json({
    ...invoice,
    vendor_name: vendor?.name ?? invoice.vendor_id,
    purchase_order: po,
    invoiceLineItems: lineItems,
    approvalRecords: approvals,
    flags: invoiceFlags,
    journalEntries: entries.map(e => ({ ...e, journalEntryLines: allLines.filter(l => l.journal_entry_id === e.journal_entry_id) })),
    amortizationSchedules: schedules.map(s => ({
      ...s,
      entries: amortEntries.filter(e => e.schedule_id === s.schedule_id),
    })),
    accrualRecords: accruals,
  })
}
