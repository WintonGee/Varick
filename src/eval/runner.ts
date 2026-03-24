import { db } from '@/db'
import { evalResults } from '@/db/schema'
import { randomUUID } from 'crypto'
import { GROUND_TRUTH } from './groundTruth'
import { processInvoice } from '@/sop/pipeline'

export async function runEval(): Promise<{ run_id: string; accuracy: number; breakdown: Record<string, number> }> {
  const run_id = randomUUID()
  const results: Array<{
    eval_id: string
    run_id: string
    invoice_id: string
    line_item_id: string | null
    check_type: 'gl_classification' | 'treatment' | 'approval_routing'
    expected_value: string
    actual_value: string
    is_correct: boolean
  }> = []

  for (const expected of GROUND_TRUTH) {
    // Always use dry_run — eval must never mutate live records
    const pipelineResult = await processInvoice(expected.invoice_id, 'dry_run')

    // Get classified line items from pipeline result (dry_run doesn't write to DB)
    const classifiedLines: Array<{ line_item_id: string; gl_account: string; treatment: string }> =
      'classified' in pipelineResult && pipelineResult.classified ? pipelineResult.classified : []

    // Get approval route from pipeline result
    const approvalRoute: string | null =
      'approval_route' in pipelineResult && pipelineResult.approval_route
        ? pipelineResult.approval_route.required_approver
        : null

    // Check GL classification + treatment for each line item
    for (const expectedLine of expected.line_items) {
      const actual = classifiedLines.find(l => l.line_item_id === expectedLine.line_item_id)

      const glCorrect = actual?.gl_account === expectedLine.expected_gl
      const treatmentCorrect = actual?.treatment === expectedLine.expected_treatment

      results.push(
        {
          eval_id: randomUUID(), run_id, invoice_id: expected.invoice_id,
          line_item_id: expectedLine.line_item_id, check_type: 'gl_classification',
          expected_value: expectedLine.expected_gl, actual_value: actual?.gl_account ?? 'none', is_correct: glCorrect,
        },
        {
          eval_id: randomUUID(), run_id, invoice_id: expected.invoice_id,
          line_item_id: expectedLine.line_item_id, check_type: 'treatment',
          expected_value: expectedLine.expected_treatment, actual_value: actual?.treatment ?? 'none', is_correct: treatmentCorrect,
        }
      )
    }

    // Check approval routing (skip for INV-006 which is flagged before routing)
    if (expected.line_items.length > 0 || approvalRoute !== null) {
      const approvalCorrect = approvalRoute === expected.expected_approval_route
      results.push({
        eval_id: randomUUID(), run_id, invoice_id: expected.invoice_id,
        line_item_id: null, check_type: 'approval_routing',
        expected_value: expected.expected_approval_route, actual_value: approvalRoute ?? 'none', is_correct: approvalCorrect,
      })
    }
  }

  await db.insert(evalResults).values(results)

  const correct = results.filter(r => r.is_correct).length
  const accuracy = results.length > 0 ? correct / results.length : 0

  const breakdown: Record<string, number> = {
    gl_classification: safeRatio(results, 'gl_classification'),
    treatment: safeRatio(results, 'treatment'),
    approval_routing: safeRatio(results, 'approval_routing'),
  }

  return { run_id, accuracy, breakdown }
}

function safeRatio(results: Array<{ check_type: string; is_correct: boolean }>, type: string): number {
  const subset = results.filter(r => r.check_type === type)
  return subset.length > 0 ? subset.filter(r => r.is_correct).length / subset.length : 0
}
