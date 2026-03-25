import { NextResponse } from 'next/server'
import { db } from '@/db'
import { corrections, evalResults } from '@/db/schema'
import { sql } from 'drizzle-orm'

export async function GET() {
  // Get all corrections
  const allCorrections = await db.select().from(corrections)

  // Get eval run history
  const evalRuns = await db.select({
    run_id: evalResults.run_id,
    total: sql<number>`count(*)`,
    correct: sql<number>`sum(case when ${evalResults.is_correct} then 1 else 0 end)`,
  })
  .from(evalResults)
  .groupBy(evalResults.run_id)

  // Count corrections by error pattern
  const patternCounts: Record<string, number> = {}
  for (const c of allCorrections) {
    const key = `${c.original_gl} → ${c.corrected_gl}`
    patternCounts[key] = (patternCounts[key] || 0) + 1
  }

  return NextResponse.json({
    corrections: allCorrections,
    totalCorrections: allCorrections.length,
    nextRetrainAt: 10 - (allCorrections.length % 10),
    evalRuns: evalRuns.map(r => ({
      run_id: r.run_id,
      accuracy: r.total > 0 ? r.correct / r.total : 0,
      total_checks: r.total,
      correct_checks: r.correct,
    })),
    patternCounts,
    trainingDataSize: 371, // from generate_training_data.py
  })
}
