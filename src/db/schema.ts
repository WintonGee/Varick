import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'

export const vendors = sqliteTable('vendors', {
  vendor_id: text('vendor_id').primaryKey(),
  name: text('name').notNull(),
})

export const purchaseOrders = sqliteTable('purchase_orders', {
  po_number: text('po_number').primaryKey(),
  vendor_id: text('vendor_id').notNull().references(() => vendors.vendor_id),
  department: text('department').notNull(),
  approved_amount: real('approved_amount').notNull(),
  date: text('date').notNull(),
})

export const glAccounts = sqliteTable('gl_accounts', {
  gl_code: text('gl_code').primaryKey(),
  account_name: text('account_name').notNull(),
  category: text('category', { enum: ['prepaid', 'asset', 'accrual', 'expense'] }).notNull(),
})

export const invoices = sqliteTable('invoices', {
  invoice_id: text('invoice_id').primaryKey(),
  vendor_id: text('vendor_id').notNull().references(() => vendors.vendor_id),
  po_number: text('po_number').references(() => purchaseOrders.po_number),
  invoice_date: text('invoice_date').notNull(),
  department: text('department').notNull(),
  total_amount: real('total_amount').notNull(),
  service_period_start: text('service_period_start'),
  service_period_end: text('service_period_end'),
  status: text('status', {
    enum: ['pending', 'po_matched', 'classified', 'pending_approval', 'approved', 'denied', 'posted', 'flagged'],
  }).notNull().default('pending'),
  mode: text('mode', { enum: ['live', 'dry_run', 'shadow'] }).notNull().default('live'),
})

export const invoiceLineItems = sqliteTable('invoice_line_items', {
  line_item_id: text('line_item_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  description: text('description').notNull(),
  amount: real('amount').notNull(),
  unit_cost: real('unit_cost'),
  quantity: integer('quantity'),
  service_period_start: text('service_period_start'),
  service_period_end: text('service_period_end'),
  gl_account: text('gl_account').references(() => glAccounts.gl_code),
  treatment: text('treatment', { enum: ['expense', 'prepaid', 'capitalize', 'accrual'] }),
  classification_status: text('classification_status', {
    enum: ['pending', 'classified', 'flagged_unclassifiable'],
  }).notNull().default('pending'),
})

export const journalEntries = sqliteTable('journal_entries', {
  journal_entry_id: text('journal_entry_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  entry_type: text('entry_type', {
    enum: ['standard', 'prepaid_initial', 'amortization', 'accrual', 'accrual_reversal'],
  }).notNull(),
  status: text('status', { enum: ['draft', 'posted', 'reversed'] }).notNull().default('draft'),
  total_amount: real('total_amount').notNull(),
  posted_at: text('posted_at'),
  reversed_by: text('reversed_by'),
})

export const journalEntryLines = sqliteTable('journal_entry_lines', {
  line_id: text('line_id').primaryKey(),
  journal_entry_id: text('journal_entry_id').notNull().references(() => journalEntries.journal_entry_id),
  gl_account: text('gl_account').notNull().references(() => glAccounts.gl_code),
  debit: real('debit').notNull().default(0),
  credit: real('credit').notNull().default(0),
  description: text('description').notNull(),
  line_item_id: text('line_item_id').references(() => invoiceLineItems.line_item_id),
})

export const amortizationSchedules = sqliteTable('amortization_schedules', {
  schedule_id: text('schedule_id').primaryKey(),
  line_item_id: text('line_item_id').notNull().references(() => invoiceLineItems.line_item_id),
  prepaid_gl_account: text('prepaid_gl_account').notNull().references(() => glAccounts.gl_code),
  expense_gl_account: text('expense_gl_account').notNull().references(() => glAccounts.gl_code),
  total_amount: real('total_amount').notNull(),
  monthly_amount: real('monthly_amount').notNull(),
  num_months: integer('num_months').notNull(),
  start_date: text('start_date').notNull(),
  end_date: text('end_date').notNull(),
})

export const amortizationEntries = sqliteTable('amortization_entries', {
  entry_id: text('entry_id').primaryKey(),
  schedule_id: text('schedule_id').notNull().references(() => amortizationSchedules.schedule_id),
  period_month: text('period_month').notNull(),
  amount: real('amount').notNull(),
  status: text('status', { enum: ['pending', 'posted'] }).notNull().default('pending'),
  journal_entry_id: text('journal_entry_id').references(() => journalEntries.journal_entry_id),
})

export const accrualRecords = sqliteTable('accrual_records', {
  accrual_id: text('accrual_id').primaryKey(),
  line_item_id: text('line_item_id').notNull().references(() => invoiceLineItems.line_item_id),
  gl_account: text('gl_account').notNull().references(() => glAccounts.gl_code),
  amount: real('amount').notNull(),
  service_period_end: text('service_period_end').notNull(),
  status: text('status', { enum: ['open', 'reversed'] }).notNull().default('open'),
  accrual_journal_entry_id: text('accrual_journal_entry_id').references(() => journalEntries.journal_entry_id),
  reversal_journal_entry_id: text('reversal_journal_entry_id').references(() => journalEntries.journal_entry_id),
})

export const approvalRecords = sqliteTable('approval_records', {
  approval_id: text('approval_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  required_approver: text('required_approver', { enum: ['auto', 'dept_manager', 'vp_finance', 'denied'] }).notNull(),
  override_reason: text('override_reason'),
  status: text('status', { enum: ['pending', 'approved', 'denied'] }).notNull().default('pending'),
  decided_at: text('decided_at'),
  notes: text('notes'),
})

export const flags = sqliteTable('flags', {
  flag_id: text('flag_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  line_item_id: text('line_item_id').references(() => invoiceLineItems.line_item_id),
  reason: text('reason', {
    enum: ['no_po', 'po_amount_tolerance_exceeded', 'unclassifiable_line_item', 'line_items_do_not_sum', 'no_approval_rule_match'],
  }).notNull(),
  details: text('details').notNull(),
  status: text('status', { enum: ['open', 'resolved'] }).notNull().default('open'),
})

export const evalResults = sqliteTable('eval_results', {
  eval_id: text('eval_id').primaryKey(),
  run_id: text('run_id').notNull(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  line_item_id: text('line_item_id').references(() => invoiceLineItems.line_item_id),
  check_type: text('check_type', { enum: ['gl_classification', 'treatment', 'approval_routing'] }).notNull(),
  expected_value: text('expected_value').notNull(),
  actual_value: text('actual_value').notNull(),
  is_correct: integer('is_correct', { mode: 'boolean' }).notNull(),
})

export const corrections = sqliteTable('corrections', {
  correction_id: text('correction_id').primaryKey(),
  line_item_id: text('line_item_id').notNull().references(() => invoiceLineItems.line_item_id),
  original_gl: text('original_gl').notNull(),
  corrected_gl: text('corrected_gl').notNull(),
  original_treatment: text('original_treatment'),
  corrected_treatment: text('corrected_treatment'),
  error_pattern: text('error_pattern'),
  notes: text('notes'),
  created_at: text('created_at').notNull(),
})

export const shadowProposals = sqliteTable('shadow_proposals', {
  proposal_id: text('proposal_id').primaryKey(),
  invoice_id: text('invoice_id').notNull().references(() => invoices.invoice_id),
  line_item_id: text('line_item_id').notNull().references(() => invoiceLineItems.line_item_id),
  proposed_gl: text('proposed_gl').notNull(),
  proposed_treatment: text('proposed_treatment').notNull(),
  proposed_approval_route: text('proposed_approval_route').notNull(),
  proposed_journal_entries: text('proposed_journal_entries').notNull(),
  review_status: text('review_status', { enum: ['pending', 'accepted', 'rejected'] }).notNull().default('pending'),
  reviewer_notes: text('reviewer_notes'),
})
