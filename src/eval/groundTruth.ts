export type ExpectedLineItem = {
  line_item_id: string
  expected_gl: string
  expected_treatment: 'expense' | 'prepaid' | 'capitalize' | 'accrual'
}

export type ExpectedInvoice = {
  invoice_id: string
  expected_approval_route: 'auto' | 'dept_manager' | 'vp_finance'
  line_items: ExpectedLineItem[]
}

export const GROUND_TRUTH: ExpectedInvoice[] = [
  {
    invoice_id: 'INV-001',
    expected_approval_route: 'vp_finance', // >$10K
    line_items: [
      { line_item_id: 'LI-001-1', expected_gl: '1310', expected_treatment: 'prepaid' },
    ],
  },
  {
    invoice_id: 'INV-002',
    expected_approval_route: 'dept_manager', // $1K–$10K
    line_items: [
      { line_item_id: 'LI-002-1', expected_gl: '5030', expected_treatment: 'expense' },
      { line_item_id: 'LI-002-2', expected_gl: '5040', expected_treatment: 'expense' },
      { line_item_id: 'LI-002-3', expected_gl: '5030', expected_treatment: 'expense' },
    ],
  },
  {
    invoice_id: 'INV-003',
    expected_approval_route: 'vp_finance', // >$10K + fixed asset
    line_items: [
      { line_item_id: 'LI-003-1', expected_gl: '5110', expected_treatment: 'expense' },
      { line_item_id: 'LI-003-2', expected_gl: '1500', expected_treatment: 'capitalize' },
      { line_item_id: 'LI-003-3', expected_gl: '1300', expected_treatment: 'prepaid' },
    ],
  },
  {
    invoice_id: 'INV-004',
    expected_approval_route: 'dept_manager', // $1K–$10K
    line_items: [
      { line_item_id: 'LI-004-1', expected_gl: '2110', expected_treatment: 'accrual' },
      { line_item_id: 'LI-004-2', expected_gl: '2100', expected_treatment: 'accrual' },
    ],
  },
  {
    invoice_id: 'INV-005',
    expected_approval_route: 'vp_finance', // >$10K
    line_items: [
      { line_item_id: 'LI-005-1', expected_gl: '5050', expected_treatment: 'expense' },
      { line_item_id: 'LI-005-2', expected_gl: '5000', expected_treatment: 'expense' },
      { line_item_id: 'LI-005-3', expected_gl: '5050', expected_treatment: 'expense' },
      { line_item_id: 'LI-005-4', expected_gl: '5000', expected_treatment: 'expense' },
    ],
  },
  {
    invoice_id: 'INV-006',
    expected_approval_route: 'auto', // flagged — no PO, never reaches approval
    line_items: [], // flagged before classification
  },
]
