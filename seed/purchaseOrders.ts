import { db } from '@/db'
import { purchaseOrders } from '@/db/schema'

export async function seedPurchaseOrders() {
  await db.insert(purchaseOrders).values([
    { po_number: 'PO-2026-044', vendor_id: 'vendor-cloudware', department: 'Engineering', approved_amount: 24000, date: '2026-01-01' },
    { po_number: 'PO-2026-051', vendor_id: 'vendor-morrison', department: 'Legal', approved_amount: 9500, date: '2026-01-15' },
    { po_number: 'PO-2026-038', vendor_id: 'vendor-techdirect', department: 'Engineering', approved_amount: 49900, date: '2026-01-20' },
    { po_number: 'PO-2025-189', vendor_id: 'vendor-apex', department: 'Operations', approved_amount: 8700, date: '2025-11-01' },
    { po_number: 'PO-2026-062', vendor_id: 'vendor-brightspark', department: 'Marketing', approved_amount: 23500, date: '2026-02-01' },
    { po_number: 'PO-2026-077', vendor_id: 'vendor-datasync', department: 'Engineering', approved_amount: 24000, date: '2026-02-10' },
    { po_number: 'PO-2026-081', vendor_id: 'vendor-wework', department: 'Operations', approved_amount: 4500, date: '2026-02-15' },
    { po_number: 'PO-2026-090', vendor_id: 'vendor-talentbridge', department: 'Engineering', approved_amount: 25000, date: '2026-02-20' },
    { po_number: 'PO-2026-085', vendor_id: 'vendor-globaltech', department: 'Engineering', approved_amount: 6800, date: '2026-02-25' },
    { po_number: 'PO-2026-092', vendor_id: 'vendor-renewtech', department: 'Operations', approved_amount: 4500, date: '2026-03-01' },
    { po_number: 'PO-2026-055', vendor_id: 'vendor-cloudflare', department: 'Engineering', approved_amount: 500, date: '2026-01-05' },
    { po_number: 'PO-2026-088', vendor_id: 'vendor-sarahchen', department: 'Marketing', approved_amount: 8000, date: '2026-02-15' },
    { po_number: 'PO-2026-095', vendor_id: 'vendor-modernspace', department: 'Operations', approved_amount: 12000, date: '2026-03-10' },
    { po_number: 'PO-2026-060', vendor_id: 'vendor-twilio', department: 'Engineering', approved_amount: 2300, date: '2026-02-20' },
    { po_number: 'PO-2026-098', vendor_id: 'vendor-freshbites', department: 'Marketing', approved_amount: 1500, date: '2026-03-01' },
  ]).onConflictDoNothing()
}
