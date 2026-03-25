'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

function StatusBadge({ status }: { status: string }) {
  return <span className={`status-${status} text-xs font-medium px-2.5 py-1 rounded-md inline-block`}>{status.replace(/_/g, ' ')}</span>
}

function ModeBadge({ mode }: { mode: string }) {
  return <span className={`mode-${mode} text-xs font-medium px-2.5 py-1 rounded-md inline-block`}>{mode.replace(/_/g, ' ')}</span>
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [modeFilter, setModeFilter] = useState('')
  const [processing, setProcessing] = useState<string | null>(null)

  const load = async () => {
    const res = await fetch(`/api/invoices${modeFilter ? `?mode=${modeFilter}` : ''}`)
    setInvoices(await res.json())
  }

  useEffect(() => { load() }, [modeFilter])

  const process = async (id: string, mode?: string) => {
    setProcessing(id)
    await fetch('/api/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoice_id: id, ...(mode ? { mode } : {}) })
    })
    await load()
    setProcessing(null)
  }

  const filters = [
    { value: '', label: 'All' },
    { value: 'live', label: 'Live' },
    { value: 'dry_run', label: 'Dry Run' },
    { value: 'shadow', label: 'Shadow' },
  ]

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-100 tracking-tight">Invoices</h1>
          <p className="text-sm text-zinc-500 mt-1">{invoices.length} invoice{invoices.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-1 bg-zinc-900/50 border border-zinc-800/60 rounded-lg p-1">
          {filters.map(f => (
            <button
              key={f.value}
              onClick={() => setModeFilter(f.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                modeFilter === f.value
                  ? 'bg-zinc-700/60 text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Vendor</th>
              <th>Department</th>
              <th>Amount</th>
              <th>Mode</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv: any) => (
              <tr key={inv.invoice_id}>
                <td>
                  <Link href={`/invoices/${inv.invoice_id}`} className="text-amber-400/90 hover:text-amber-300 font-mono text-xs font-medium transition-colors">
                    {inv.invoice_id}
                  </Link>
                </td>
                <td className="text-zinc-300">{inv.vendor_id.replace('vendor-', '')}</td>
                <td className="text-zinc-400">{inv.department}</td>
                <td className="col-mono">${inv.total_amount.toLocaleString()}</td>
                <td><ModeBadge mode={inv.mode} /></td>
                <td><StatusBadge status={inv.status} /></td>
                <td className="text-right">
                  {inv.status === 'pending' && (
                    <div className="flex gap-1.5 justify-end">
                      <button
                        disabled={processing === inv.invoice_id}
                        onClick={() => process(inv.invoice_id)}
                        className="text-xs font-medium px-3 py-1.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/20 hover:bg-amber-500/25 hover:border-amber-500/40 transition-all disabled:opacity-40"
                      >
                        {processing === inv.invoice_id ? 'Processing...' : 'Process'}
                      </button>
                      <button
                        disabled={processing === inv.invoice_id}
                        onClick={() => process(inv.invoice_id, 'dry_run')}
                        className="text-xs font-medium px-3 py-1.5 rounded-md bg-sky-500/10 text-sky-400 border border-sky-500/20 hover:bg-sky-500/20 hover:border-sky-500/30 transition-all disabled:opacity-40"
                      >
                        Dry Run
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
