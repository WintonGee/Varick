'use client'
import { useEffect, useState } from 'react'

function StatusBadge({ status }: { status: string }) {
  return <span className={`status-${status} text-xs font-medium px-2.5 py-1 rounded-md inline-block`}>{status.replace(/_/g, ' ')}</span>
}

export default function ShadowPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [processing, setProcessing] = useState(false)

  const load = async () => {
    const res = await fetch('/api/invoices?mode=shadow')
    setInvoices(await res.json())
  }

  useEffect(() => { load() }, [])

  const processAll = async () => {
    setProcessing(true)
    for (const inv of invoices.filter(i => i.status === 'pending')) {
      await fetch('/api/process', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invoice_id: inv.invoice_id }) })
    }
    await load()
    setProcessing(false)
  }

  const pendingCount = invoices.filter(i => i.status === 'pending').length

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-100 tracking-tight">Shadow Mode</h1>
          <p className="text-sm text-zinc-500 mt-1">10 unlabeled invoices — proposals generated without posting</p>
        </div>
        {pendingCount > 0 && (
          <button
            onClick={processAll}
            disabled={processing}
            className="text-xs font-medium px-4 py-2.5 rounded-lg bg-violet-500/15 text-violet-400 border border-violet-500/25 hover:bg-violet-500/25 hover:border-violet-500/40 transition-all disabled:opacity-40"
          >
            {processing ? 'Processing...' : `Process All (${pendingCount})`}
          </button>
        )}
      </div>

      <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Vendor</th>
              <th>Department</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv: any) => (
              <tr key={inv.invoice_id}>
                <td className="font-mono text-xs font-medium text-violet-400/80">{inv.invoice_id}</td>
                <td className="text-zinc-300">{inv.vendor_id.replace('vendor-', '')}</td>
                <td className="text-zinc-400">{inv.department}</td>
                <td className="col-mono">${inv.total_amount.toLocaleString()}</td>
                <td><StatusBadge status={inv.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
