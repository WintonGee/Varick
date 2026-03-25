'use client'
import { useEffect, useState } from 'react'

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
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-100 tracking-tight">Approvals</h1>
        <p className="text-sm text-zinc-500 mt-1">
          {invoices.length === 0
            ? 'No invoices pending approval'
            : `${invoices.length} invoice${invoices.length !== 1 ? 's' : ''} awaiting decision`
          }
        </p>
      </div>

      {invoices.length === 0 && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-12 text-center">
          <p className="text-zinc-600 text-sm">All clear. Process invoices from the Invoices page to generate approvals.</p>
        </div>
      )}

      <div className="space-y-3">
        {invoices.map((inv: any) => (
          <div key={inv.invoice_id} className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-5 flex items-center justify-between group hover:border-zinc-700/60 transition-colors">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-medium text-amber-400/90">{inv.invoice_id}</span>
                <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-amber-900/30 text-amber-400 border border-amber-600/30">
                  {inv.approvalRecords?.[0]?.required_approver?.replace(/_/g, ' ') ?? 'unknown'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm text-zinc-400">
                <span>{inv.department}</span>
                <span className="text-zinc-700">/</span>
                <span className="font-mono tabular-nums">${inv.total_amount.toLocaleString()}</span>
              </div>
              {inv.approvalRecords?.[0]?.override_reason && (
                <p className="text-xs text-zinc-600">{inv.approvalRecords[0].override_reason}</p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => decide(inv.invoice_id, 'approved')}
                className="text-xs font-medium px-4 py-2 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/25 hover:border-emerald-500/40 transition-all"
              >
                Approve
              </button>
              <button
                onClick={() => decide(inv.invoice_id, 'denied')}
                className="text-xs font-medium px-4 py-2 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 hover:border-red-500/30 transition-all"
              >
                Deny
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
