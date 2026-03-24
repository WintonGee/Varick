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

  const rows = await db.select().from(invoices)
  // Apply filters manually since we can't use conditions[] with select()
  const filtered = rows.filter(row => {
    if (mode && row.mode !== mode) return false
    if (status && row.status !== status) return false
    return true
  })

  return NextResponse.json(filtered)
}
