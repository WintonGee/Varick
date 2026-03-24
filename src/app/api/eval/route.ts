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
