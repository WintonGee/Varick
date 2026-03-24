'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export default function ApprovalsPage() {
  const [invoices, setInvoices] = useState<any[]>([])

  const load = async () => {
    const res = await fetch('/api/invoices?status=pending_approval')
    setInvoices(await res.json())
  }

  useEffect(() => { load() }, [])

  const decide = async (invoice_id: string, decision: 'approved' | 'denied') => {
    await fetch('/api/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoice_id, decision }),
    })
    await load()
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pending Approvals</h1>
      {invoices.length === 0 && <p className="text-gray-400">No invoices pending approval.</p>}
      {invoices.map((inv: any) => (
        <div key={inv.invoice_id} className="bg-gray-900 border border-gray-800 rounded-lg p-4 flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-medium">{inv.invoice_id} <Badge variant="outline">{inv.approvalRecords?.[0]?.required_approver}</Badge></div>
            <div className="text-sm text-gray-400">{inv.department} · ${inv.total_amount.toLocaleString()}</div>
            {inv.approvalRecords?.[0]?.override_reason && (
              <div className="text-xs text-gray-500">{inv.approvalRecords[0].override_reason}</div>
            )}
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => decide(inv.invoice_id, 'approved')}>Approve</Button>
            <Button size="sm" variant="destructive" onClick={() => decide(inv.invoice_id, 'denied')}>Deny</Button>
          </div>
        </div>
      ))}
    </div>
  )
}
