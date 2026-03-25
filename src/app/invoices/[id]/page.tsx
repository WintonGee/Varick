'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'

function StatusBadge({ status }: { status: string }) {
  return <span className={`status-${status} text-xs font-medium px-2.5 py-1 rounded-md inline-block`}>{status.replace(/_/g, ' ')}</span>
}

function ModeBadge({ mode }: { mode: string }) {
  return <span className={`mode-${mode} text-xs font-medium px-2.5 py-1 rounded-md inline-block`}>{mode.replace(/_/g, ' ')}</span>
}

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const [invoice, setInvoice] = useState<any>(null)

  useEffect(() => {
    fetch(`/api/invoices/${id}`).then(r => r.json()).then(setInvoice)
  }, [id])

  if (!invoice) return (
    <div className="flex items-center justify-center h-64 text-zinc-500 text-sm">Loading...</div>
  )

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Breadcrumb + Header */}
      <div>
        <Link href="/invoices" className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors">&larr; Back to invoices</Link>
        <div className="flex items-center gap-3 mt-3">
          <h1 className="text-2xl font-semibold text-zinc-100 tracking-tight font-mono">{invoice.invoice_id}</h1>
          <StatusBadge status={invoice.status} />
          <ModeBadge mode={invoice.mode} />
        </div>
      </div>

      {/* Meta */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Vendor', value: invoice.vendor_id.replace('vendor-', '') },
          { label: 'Department', value: invoice.department },
          { label: 'Date', value: invoice.invoice_date },
          { label: 'Total', value: `$${invoice.total_amount.toLocaleString()}`, mono: true },
        ].map(item => (
          <div key={item.label} className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-4">
            <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">{item.label}</p>
            <p className={`text-sm font-medium text-zinc-200 mt-1.5 ${item.mono ? 'font-mono tabular-nums' : ''}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* Flags */}
      {invoice.flags?.length > 0 && (
        <div className="bg-red-950/30 border border-red-800/40 rounded-xl p-5">
          <h2 className="text-xs uppercase tracking-wider text-red-400 font-medium mb-3">Flags</h2>
          <div className="space-y-2">
            {invoice.flags.map((f: any) => (
              <div key={f.flag_id} className="flex items-start gap-2 text-sm">
                <span className="text-red-500 mt-0.5">!</span>
                <div>
                  <span className="text-red-300 font-medium">{f.reason.replace(/_/g, ' ')}</span>
                  <span className="text-red-400/70 ml-2">{f.details}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Line Items */}
      <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800/60">
          <h2 className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Line Items</h2>
        </div>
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
            {invoice.invoiceLineItems?.map((li: any) => (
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
                    ? <span className={`text-xs font-medium px-2 py-1 rounded-md ${
                        li.treatment === 'prepaid' ? 'bg-sky-900/30 text-sky-400' :
                        li.treatment === 'capitalize' ? 'bg-violet-900/30 text-violet-400' :
                        li.treatment === 'accrual' ? 'bg-amber-900/30 text-amber-400' :
                        'bg-zinc-800/50 text-zinc-400'
                      }`}>{li.treatment}</span>
                    : <span className="text-zinc-600 text-xs">pending</span>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Journal Entries */}
      {invoice.journalEntries?.length > 0 && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-800/60">
            <h2 className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Journal Entries</h2>
          </div>
          {invoice.journalEntries.map((je: any) => (
            <div key={je.journal_entry_id} className="p-5 border-b border-zinc-800/30 last:border-0">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-mono text-zinc-500">{je.journal_entry_id.slice(0, 8)}</span>
                <StatusBadge status={je.status} />
                <span className="text-xs text-zinc-500 capitalize">{je.entry_type.replace(/_/g, ' ')}</span>
              </div>
              {je.journalEntryLines?.length > 0 && (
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
                    {je.journalEntryLines.map((line: any) => (
                      <tr key={line.line_id}>
                        <td><span className="font-mono text-xs bg-zinc-800/60 px-2 py-1 rounded text-zinc-300">{line.gl_account}</span></td>
                        <td className="col-mono">{line.debit > 0 ? `$${line.debit.toLocaleString()}` : ''}</td>
                        <td className="col-mono">{line.credit > 0 ? `$${line.credit.toLocaleString()}` : ''}</td>
                        <td className="text-zinc-400 text-xs">{line.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
