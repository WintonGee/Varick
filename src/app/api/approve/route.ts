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
