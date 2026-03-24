import { describe, it, expect } from 'vitest'
import { verifyLineItemSum, buildJournalEntry } from './journalPosting'

describe('verifyLineItemSum', () => {
  it('passes when line items sum to invoice total', () => {
    const result = verifyLineItemSum(100, [40, 60])
    expect(result.valid).toBe(true)
    expect(result.flag).toBeNull()
  })

  it('fails when line items do not sum to invoice total', () => {
    const result = verifyLineItemSum(100, [40, 50])
    expect(result.valid).toBe(false)
    expect(result.flag).toBe('line_items_do_not_sum')
  })

  it('allows 1 cent rounding tolerance', () => {
    const result = verifyLineItemSum(100, [33.33, 33.33, 33.33])
    expect(result.valid).toBe(true)
  })

  it('fails when difference exceeds 1 cent', () => {
    const result = verifyLineItemSum(100, [30, 30])
    expect(result.valid).toBe(false)
  })
})

describe('buildJournalEntry', () => {
  it('builds a standard expense journal entry', () => {
    const entry = buildJournalEntry('INV-001', 'standard', [
      { gl_account: '5010', amount: 1000, description: 'Software subscription', line_item_id: 'LI-1' },
    ])
    expect(entry.lines).toHaveLength(1)
    expect(entry.lines[0].debit).toBe(1000)
    expect(entry.lines[0].credit).toBe(0)
    expect(entry.lines[0].gl_account).toBe('5010')
    expect(entry.total_amount).toBe(1000)
    expect(entry.invoice_id).toBe('INV-001')
    expect(entry.entry_type).toBe('standard')
  })

  it('sums total correctly across multiple lines', () => {
    const entry = buildJournalEntry('INV-002', 'standard', [
      { gl_account: '5030', amount: 4500, description: 'Patent filing', line_item_id: 'LI-1' },
      { gl_account: '5040', amount: 3200, description: 'Consulting', line_item_id: 'LI-2' },
    ])
    expect(entry.total_amount).toBe(7700)
    expect(entry.lines).toHaveLength(2)
  })

  it('generates unique IDs for journal_entry_id and line_id', () => {
    const entry1 = buildJournalEntry('INV-001', 'standard', [
      { gl_account: '5010', amount: 100, description: 'Test', line_item_id: 'LI-1' },
    ])
    const entry2 = buildJournalEntry('INV-001', 'standard', [
      { gl_account: '5010', amount: 100, description: 'Test', line_item_id: 'LI-1' },
    ])
    expect(entry1.journal_entry_id).not.toBe(entry2.journal_entry_id)
    expect(entry1.lines[0].line_id).not.toBe(entry2.lines[0].line_id)
  })
})
