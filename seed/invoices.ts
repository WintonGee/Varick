import { db } from '@/db'
import { invoices, invoiceLineItems } from '@/db/schema'

export async function seedInvoices() {
  // LABELED INVOICES (mode: live)
  await db.insert(invoices).values([
    { invoice_id: 'INV-001', vendor_id: 'vendor-cloudware', po_number: 'PO-2026-044', invoice_date: '2026-01-05', department: 'Engineering', total_amount: 24000, mode: 'live' },
    { invoice_id: 'INV-002', vendor_id: 'vendor-morrison', po_number: 'PO-2026-051', invoice_date: '2026-01-20', department: 'Legal', total_amount: 9500, mode: 'live' },
    { invoice_id: 'INV-003', vendor_id: 'vendor-techdirect', po_number: 'PO-2026-038', invoice_date: '2026-02-01', department: 'Engineering', total_amount: 49900, mode: 'live' },
    { invoice_id: 'INV-004', vendor_id: 'vendor-apex', po_number: 'PO-2025-189', invoice_date: '2026-01-15', department: 'Operations', total_amount: 8700, service_period_start: '2025-12-01', service_period_end: '2025-12-31', mode: 'live' },
    { invoice_id: 'INV-005', vendor_id: 'vendor-brightspark', po_number: 'PO-2026-062', invoice_date: '2026-02-10', department: 'Marketing', total_amount: 23500, mode: 'live' },
    { invoice_id: 'INV-006', vendor_id: 'vendor-quickprint', po_number: null, invoice_date: '2026-02-20', department: 'Marketing', total_amount: 3800, mode: 'live' },
  ]).onConflictDoNothing()

  await db.insert(invoiceLineItems).values([
    // INV-001
    { line_item_id: 'LI-001-1', invoice_id: 'INV-001', description: 'Annual Platform License (Jan–Dec 2026)', amount: 24000, unit_cost: 24000, service_period_start: '2026-01-01', service_period_end: '2026-12-31' },
    // INV-002
    { line_item_id: 'LI-002-1', invoice_id: 'INV-002', description: 'Patent filing & prosecution', amount: 4500 },
    { line_item_id: 'LI-002-2', invoice_id: 'INV-002', description: 'Regulatory compliance review & advisory', amount: 3200 },
    { line_item_id: 'LI-002-3', invoice_id: 'INV-002', description: 'Contract review for marketing partnership', amount: 1800 },
    // INV-003
    { line_item_id: 'LI-003-1', invoice_id: 'INV-003', description: 'MacBook Pro 14" (3x $1,800)', amount: 5400, unit_cost: 1800, quantity: 3 },
    { line_item_id: 'LI-003-2', invoice_id: 'INV-003', description: 'Dell PowerEdge R760 Server', amount: 8500, unit_cost: 8500, quantity: 1 },
    { line_item_id: 'LI-003-3', invoice_id: 'INV-003', description: 'AWS Reserved Instances Annual (Feb 26–Jan 27)', amount: 36000, service_period_start: '2026-02-01', service_period_end: '2027-01-31' },
    // INV-004
    { line_item_id: 'LI-004-1', invoice_id: 'INV-004', description: 'Operational efficiency assessment – Dec 2025', amount: 7500, service_period_start: '2025-12-01', service_period_end: '2025-12-31' },
    { line_item_id: 'LI-004-2', invoice_id: 'INV-004', description: 'Travel expenses – Dec 2025 on-site visits', amount: 1200, service_period_start: '2025-12-01', service_period_end: '2025-12-31' },
    // INV-005
    { line_item_id: 'LI-005-1', invoice_id: 'INV-005', description: 'Q1 digital ad campaign management', amount: 15000 },
    { line_item_id: 'LI-005-2', invoice_id: 'INV-005', description: 'Branded company t-shirts (500 units)', amount: 2000, quantity: 500 },
    { line_item_id: 'LI-005-3', invoice_id: 'INV-005', description: 'Conference booth rental – Mar 2026', amount: 5000 },
    { line_item_id: 'LI-005-4', invoice_id: 'INV-005', description: 'Conference attendee gift bags (branded)', amount: 1500 },
    // INV-006 (no PO — will be flagged)
    { line_item_id: 'LI-006-1', invoice_id: 'INV-006', description: 'Rush printing – sales brochures (5,000 units)', amount: 3800, quantity: 5000 },
  ]).onConflictDoNothing()

  // UNLABELED INVOICES (mode: shadow)
  await db.insert(invoices).values([
    { invoice_id: 'UL-1', vendor_id: 'vendor-datasync', po_number: 'PO-2026-077', invoice_date: '2026-02-15', department: 'Engineering', total_amount: 24000, mode: 'shadow' },
    { invoice_id: 'UL-2', vendor_id: 'vendor-wework', po_number: 'PO-2026-081', invoice_date: '2026-03-01', department: 'Operations', total_amount: 4500, mode: 'shadow' },
    { invoice_id: 'UL-3', vendor_id: 'vendor-talentbridge', po_number: 'PO-2026-090', invoice_date: '2026-02-28', department: 'Engineering', total_amount: 25000, mode: 'shadow' },
    { invoice_id: 'UL-4', vendor_id: 'vendor-globaltech', po_number: 'PO-2026-085', invoice_date: '2026-03-05', department: 'Engineering', total_amount: 6800, mode: 'shadow' },
    { invoice_id: 'UL-5', vendor_id: 'vendor-renewtech', po_number: 'PO-2026-092', invoice_date: '2026-03-10', department: 'Operations', total_amount: 4500, mode: 'shadow' },
    { invoice_id: 'UL-6', vendor_id: 'vendor-cloudflare', po_number: 'PO-2026-055', invoice_date: '2026-01-10', department: 'Engineering', total_amount: 500, mode: 'shadow' },
    { invoice_id: 'UL-7', vendor_id: 'vendor-sarahchen', po_number: 'PO-2026-088', invoice_date: '2026-02-20', department: 'Marketing', total_amount: 8000, mode: 'shadow' },
    { invoice_id: 'UL-8', vendor_id: 'vendor-modernspace', po_number: 'PO-2026-095', invoice_date: '2026-03-15', department: 'Operations', total_amount: 12000, mode: 'shadow' },
    { invoice_id: 'UL-9', vendor_id: 'vendor-twilio', po_number: 'PO-2026-060', invoice_date: '2026-02-28', department: 'Engineering', total_amount: 2300, mode: 'shadow' },
    { invoice_id: 'UL-10', vendor_id: 'vendor-freshbites', po_number: 'PO-2026-098', invoice_date: '2026-03-08', department: 'Marketing', total_amount: 1500, mode: 'shadow' },
  ]).onConflictDoNothing()

  await db.insert(invoiceLineItems).values([
    { line_item_id: 'UL-1-1', invoice_id: 'UL-1', description: 'Annual Platform License (Feb 26–Jan 27)', amount: 18000, service_period_start: '2026-02-01', service_period_end: '2027-01-31' },
    { line_item_id: 'UL-1-2', invoice_id: 'UL-1', description: 'Premium Support & Implementation Services', amount: 6000 },
    { line_item_id: 'UL-2-1', invoice_id: 'UL-2', description: 'Monthly hot desk membership – 15 seats, Mar 2026', amount: 4500 },
    { line_item_id: 'UL-3-1', invoice_id: 'UL-3', description: 'Placement fee – Senior Software Engineer', amount: 25000 },
    { line_item_id: 'UL-4-1', invoice_id: 'UL-4', description: 'Conference registration (2 attendees)', amount: 3600, quantity: 2 },
    { line_item_id: 'UL-4-2', invoice_id: 'UL-4', description: 'Flight + hotel – SF, 3 nights', amount: 3200 },
    { line_item_id: 'UL-5-1', invoice_id: 'UL-5', description: 'Refurbished Dell 27" monitors (10x $450)', amount: 4500, unit_cost: 450, quantity: 10 },
    { line_item_id: 'UL-6-1', invoice_id: 'UL-6', description: 'Domain renewal – 1 year', amount: 200 },
    { line_item_id: 'UL-6-2', invoice_id: 'UL-6', description: 'SSL certificate – wildcard, 1 year', amount: 300, service_period_start: '2026-01-10', service_period_end: '2027-01-09' },
    { line_item_id: 'UL-7-1', invoice_id: 'UL-7', description: 'Brand identity redesign – logo, guidelines, assets', amount: 8000 },
    { line_item_id: 'UL-8-1', invoice_id: 'UL-8', description: 'Open floor plan conversion – demolition & rebuild', amount: 12000 },
    { line_item_id: 'UL-9-1', invoice_id: 'UL-9', description: 'SMS API overage – Feb 2026 (usage-based)', amount: 2300 },
    { line_item_id: 'UL-10-1', invoice_id: 'UL-10', description: 'Catering – product launch celebration (75 guests)', amount: 1500 },
  ]).onConflictDoNothing()
}
