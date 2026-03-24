import { randomUUID } from 'crypto'

type JournalLine = {
  gl_account: string
  amount: number
  description: string
  line_item_id: string
}

type BuiltJournalEntryLine = {
  line_id: string
  gl_account: string
  debit: number
  credit: number
  description: string
  line_item_id: string
}

type BuiltJournalEntry = {
  journal_entry_id: string
  invoice_id: string
  entry_type: string
  total_amount: number
  lines: BuiltJournalEntryLine[]
}

export function verifyLineItemSum(
  invoiceTotal: number,
  lineAmounts: number[]
): { valid: boolean; flag: 'line_items_do_not_sum' | null } {
  const sum = lineAmounts.reduce((a, b) => a + b, 0)
  const diff = Math.abs(sum - invoiceTotal)
  if (diff > 0.015) {
    return { valid: false, flag: 'line_items_do_not_sum' }
  }
  return { valid: true, flag: null }
}

export function buildJournalEntry(
  invoiceId: string,
  entryType: string,
  lines: JournalLine[]
): BuiltJournalEntry {
  return {
    journal_entry_id: randomUUID(),
    invoice_id: invoiceId,
    entry_type: entryType,
    total_amount: lines.reduce((s, l) => s + l.amount, 0),
    lines: lines.map(l => ({
      line_id: randomUUID(),
      gl_account: l.gl_account,
      debit: l.amount,
      credit: 0,
      description: l.description,
      line_item_id: l.line_item_id,
    })),
  }
}
