'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

function StatusBadge({ status }: { status: string }) {
  return <span className={`status-${status} text-xs font-medium px-2.5 py-1 rounded-md inline-block`}>{status.replace(/_/g, ' ')}</span>
}

function ModeBadge({ mode }: { mode: string }) {
  return <span className={`mode-${mode} text-xs font-medium px-2.5 py-1 rounded-md inline-block`}>{mode.replace(/_/g, ' ')}</span>
}

function TreatmentBadge({ treatment }: { treatment: string }) {
  const colors: Record<string, string> = {
    prepaid: 'bg-sky-900/30 text-sky-400',
    capitalize: 'bg-violet-900/30 text-violet-400',
    accrual: 'bg-amber-900/30 text-amber-400',
    expense: 'bg-zinc-800/50 text-zinc-400',
  }
  return <span className={`text-xs font-medium px-2 py-0.5 rounded ${colors[treatment] ?? colors.expense}`}>{treatment}</span>
}

type DryRunResult = {
  invoiceId: string
  status: string
  classified?: Array<{ line_item_id: string; description: string; amount: number; gl_account: string; treatment: string }>
  approval_route?: { required_approver: string; override_reason: string | null }
  journal_entry?: { entry_type: string; total_amount: number; lines: Array<{ gl_account: string; debit: number; credit: number; description: string }> }
  reason?: string
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [modeFilter, setModeFilter] = useState('')
  const [processing, setProcessing] = useState<string | null>(null)
  const [dryRunResult, setDryRunResult] = useState<DryRunResult | null>(null)

  const load = async () => {
    const res = await fetch(`/api/invoices${modeFilter ? `?mode=${modeFilter}` : ''}`)
    setInvoices(await res.json())
  }

  useEffect(() => { load() }, [modeFilter])

  const process = async (id: string, mode?: string) => {
    setProcessing(id)
    const res = await fetch('/api/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoice_id: id, ...(mode ? { mode } : {}) })
    })
    const data = await res.json()
    if (mode === 'dry_run') {
      setDryRunResult({ invoiceId: id, ...data })
    } else {
      setDryRunResult(null)
    }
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

      {/* Dry Run Results Panel */}
      {dryRunResult && (
        <div className="bg-sky-950/20 border border-sky-800/40 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-sky-800/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xs uppercase tracking-wider text-sky-400 font-medium">Dry Run Result</span>
              <span className="font-mono text-xs text-sky-300">{dryRunResult.invoiceId}</span>
              <StatusBadge status={dryRunResult.status} />
            </div>
            <button onClick={() => setDryRunResult(null)} className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors">Dismiss</button>
          </div>

          {dryRunResult.status === 'flagged' && (
            <div className="px-5 py-4 text-sm text-red-400">
              Flagged: {dryRunResult.reason?.replace(/_/g, ' ')}
            </div>
          )}

          {dryRunResult.classified && dryRunResult.classified.length > 0 && (
            <div className="px-5 py-4 border-b border-sky-800/20">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium mb-3">Proposed Classifications</p>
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
                  {dryRunResult.classified.map((line) => (
                    <tr key={line.line_item_id}>
                      <td className="text-zinc-300">{line.description}</td>
                      <td className="col-mono">${line.amount.toLocaleString()}</td>
                      <td><span className="font-mono text-xs bg-zinc-800/60 px-2 py-1 rounded text-sky-300">{line.gl_account}</span></td>
                      <td><TreatmentBadge treatment={line.treatment} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {dryRunResult.approval_route && (
            <div className="px-5 py-4 border-b border-sky-800/20 flex items-center gap-4 text-sm">
              <span className="text-zinc-500">Approval route:</span>
              <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-amber-900/30 text-amber-400 border border-amber-600/30">
                {dryRunResult.approval_route.required_approver.replace(/_/g, ' ')}
              </span>
              {dryRunResult.approval_route.override_reason && (
                <span className="text-xs text-zinc-600">{dryRunResult.approval_route.override_reason}</span>
              )}
            </div>
          )}

          {dryRunResult.journal_entry && (
            <div className="px-5 py-4">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium mb-3">
                Proposed Journal Entry
                <span className="text-zinc-600 ml-2 normal-case">({dryRunResult.journal_entry.entry_type.replace(/_/g, ' ')})</span>
              </p>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>GL Account</th>
                    <th>Debit</th>
                    <th>Credit</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {dryRunResult.journal_entry.lines.map((line, i) => (
                    <tr key={i}>
                      <td><span className="font-mono text-xs bg-zinc-800/60 px-2 py-1 rounded text-sky-300">{line.gl_account}</span></td>
                      <td className="col-mono">{line.debit > 0 ? `$${line.debit.toLocaleString()}` : ''}</td>
                      <td className="col-mono">{line.credit > 0 ? `$${line.credit.toLocaleString()}` : ''}</td>
                      <td className="text-zinc-400 text-xs">{line.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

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
