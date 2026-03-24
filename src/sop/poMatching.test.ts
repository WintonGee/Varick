import { describe, it, expect } from 'vitest'
import { matchPO } from './poMatching'

const mockPOs = [
  { po_number: 'PO-2026-044', approved_amount: 24000, vendor_id: 'vendor-cloudware', department: 'Engineering', date: '2026-01-01' },
]

describe('matchPO', () => {
  it('matches invoice to PO within 10% tolerance', () => {
    const result = matchPO('PO-2026-044', 24000, mockPOs)
    expect(result.matched).toBe(true)
    expect(result.flag).toBeNull()
  })

  it('matches at exactly 10% over', () => {
    const result = matchPO('PO-2026-044', 26400, mockPOs) // 10% over 24000
    expect(result.matched).toBe(true)
  })

  it('flags when amount exceeds 10% tolerance', () => {
    const result = matchPO('PO-2026-044', 27000, mockPOs)
    expect(result.matched).toBe(false)
    expect(result.flag).toBe('po_amount_tolerance_exceeded')
  })

  it('flags when no PO found by number', () => {
    const result = matchPO('PO-NONE', 1000, mockPOs)
    expect(result.matched).toBe(false)
    expect(result.flag).toBe('no_po')
  })

  it('flags when po_number is null', () => {
    const result = matchPO(null, 1000, mockPOs)
    expect(result.matched).toBe(false)
    expect(result.flag).toBe('no_po')
  })
})
