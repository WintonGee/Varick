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

  const [{ total }] = await db.select({ total: count() }).from(corrections)
  const shouldRetrain = total % AUTO_RETRAIN_THRESHOLD === 0

  if (shouldRetrain) {
    // Fire-and-forget — don't await, let it run in background
    fetch('http://localhost:3000/api/retrain', { method: 'POST' }).catch(() => {})
  }

  return NextResponse.json({ success: true, total_corrections: total, retrain_triggered: shouldRetrain })
}
