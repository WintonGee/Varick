import { NextRequest, NextResponse } from 'next/server'
import { processInvoice } from '@/sop/pipeline'

export async function POST(req: NextRequest) {
  const { invoice_id, mode } = await req.json()
  if (!invoice_id) return NextResponse.json({ error: 'invoice_id required' }, { status: 400 })

  try {
    const result = await processInvoice(invoice_id, mode)
    return NextResponse.json(result)
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
