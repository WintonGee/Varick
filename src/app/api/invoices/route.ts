import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { invoices, vendors } from '@/db/schema'
import { eq } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('mode')
  const status = req.nextUrl.searchParams.get('status')

  const rows = await db.select().from(invoices)
  const allVendors = await db.select().from(vendors)
  const vendorMap = Object.fromEntries(allVendors.map(v => [v.vendor_id, v.name]))

  const filtered = rows.filter(row => {
    if (mode && row.mode !== mode) return false
    if (status && row.status !== status) return false
    return true
  })

  return NextResponse.json(filtered.map(inv => ({
    ...inv,
    vendor_name: vendorMap[inv.vendor_id] ?? inv.vendor_id,
  })))
}
