'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

function TreatmentBadge({ treatment }: { treatment: string }) {
  const colors: Record<string, string> = {
    prepaid: 'bg-sky-900/30 text-sky-400',
    capitalize: 'bg-violet-900/30 text-violet-400',
    accrual: 'bg-amber-900/30 text-amber-400',
    expense: 'bg-zinc-800/50 text-zinc-400',
  }
  return <span className={`text-xs font-medium px-2 py-0.5 rounded ${colors[treatment] ?? colors.expense}`}>{treatment}</span>
}

export default function ApprovalsPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)
  const [details, setDetails] = useState<Record<string, any>>({})

  const load = async () => {
    const res = await fetch('/api/invoices?status=pending_approval')
    setInvoices(await res.json())
  }

  useEffect(() => { load() }, [])

  const toggle = async (id: string) => {
    if (expanded === id) {
      setExpanded(null)
      return
    }
    setExpanded(id)
    if (!details[id]) {
      const res = await fetch(`/api/invoices/${id}`)
      const data = await res.json()
      setDetails(prev => ({ ...prev, [id]: data }))
    }
  }

  const decide = async (invoice_id: string, decision: 'approved' | 'denied') => {
    await fetch('/api/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoice_id, decision }),
    })
    setExpanded(null)
    await load()
  }

  return (
    <div className="space-y-6 max-w-5xl">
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
        {invoices.map((inv: any) => {
          const isExpanded = expanded === inv.invoice_id
          const detail = details[inv.invoice_id]

          return (
            <div key={inv.invoice_id} className={`bg-zinc-900/30 border rounded-xl overflow-hidden transition-colors ${isExpanded ? 'border-amber-700/40' : 'border-zinc-800/60 hover:border-zinc-700/60'}`}>
              {/* Header row */}
              <div className="p-5 flex items-center justify-between">
                <button onClick={() => toggle(inv.invoice_id)} className="flex-1 text-left space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-medium text-amber-400/90">{inv.invoice_id}</span>
                    <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-amber-900/30 text-amber-400 border border-amber-600/30">
                      {inv.approvalRecords?.[0]?.required_approver?.replace(/_/g, ' ') ?? 'unknown'}
                    </span>
                    <span className="text-xs text-zinc-600">{isExpanded ? '▾' : '▸'} details</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-zinc-400">
                    <span>{inv.vendor_id?.replace('vendor-', '')}</span>
                    <span className="text-zinc-700">/</span>
                    <span>{inv.department}</span>
                    <span className="text-zinc-700">/</span>
                    <span className="font-mono tabular-nums">${inv.total_amount.toLocaleString()}</span>
                  </div>
                  {inv.approvalRecords?.[0]?.override_reason && (
                    <p className="text-xs text-zinc-600">{inv.approvalRecords[0].override_reason}</p>
                  )}
                </button>
                <div className="flex gap-2 ml-4">
                  <Link
                    href={`/invoices/${inv.invoice_id}`}
                    className="text-xs font-medium px-3 py-2 rounded-lg bg-zinc-800/40 text-zinc-400 border border-zinc-700/30 hover:text-zinc-200 hover:border-zinc-600/40 transition-all"
                  >
                    Full Detail
                  </Link>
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

              {/* Expanded detail */}
              {isExpanded && (
                <div className="border-t border-zinc-800/40">
                  {!detail ? (
                    <div className="px-5 py-4 text-xs text-zinc-500">Loading...</div>
                  ) : (
                    <>
                      {/* Line Items */}
                      <div className="px-5 py-4">
                        <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium mb-3">Line Items</p>
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Description</th>
                              <th>Amount</th>
                              <th>GL Account</th>
                              <th>Treatment</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.invoiceLineItems?.map((li: any) => (
                              <tr key={li.line_item_id}>
                                <td className="text-zinc-300">{li.description}</td>
                                <td className="col-mono">${li.amount.toLocaleString()}</td>
                                <td>
                                  {li.gl_account
                                    ? <span className="font-mono text-xs bg-zinc-800/60 px-2 py-1 rounded text-zinc-300">{li.gl_account}</span>
                                    : <span className="text-zinc-600 text-xs">pending</span>
                                  }
                                </td>
                                <td>
                                  {li.treatment
                                    ? <TreatmentBadge treatment={li.treatment} />
                                    : <span className="text-zinc-600 text-xs">pending</span>
                                  }
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Invoice meta */}
                      <div className="px-5 py-3 border-t border-zinc-800/30 flex items-center gap-6 text-xs text-zinc-500">
                        <span>Date: <span className="text-zinc-400">{detail.invoice_date}</span></span>
                        <span>PO: <span className="text-zinc-400 font-mono">{detail.po_number ?? 'none'}</span></span>
                        {detail.service_period_start && (
                          <span>Service: <span className="text-zinc-400">{detail.service_period_start} to {detail.service_period_end}</span></span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
