type PO = {
  po_number: string
  approved_amount: number
  vendor_id: string
  department: string
  date: string
}

type MatchResult = {
  matched: boolean
  flag: 'no_po' | 'po_amount_tolerance_exceeded' | null
  po: PO | null
}

export function matchPO(
  poNumber: string | null,
  invoiceAmount: number,
  pos: PO[]
): MatchResult {
  if (!poNumber) {
    return { matched: false, flag: 'no_po', po: null }
  }

  const po = pos.find(p => p.po_number === poNumber)
  if (!po) {
    return { matched: false, flag: 'no_po', po: null }
  }

  const variance = Math.abs(invoiceAmount - po.approved_amount) / po.approved_amount
  if (variance > 0.10) {
    return { matched: false, flag: 'po_amount_tolerance_exceeded', po }
  }

  return { matched: true, flag: null, po }
}
