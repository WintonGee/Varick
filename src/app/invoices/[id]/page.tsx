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

function TreatmentBadge({ treatment }: { treatment: string }) {
  const colors: Record<string, string> = {
    prepaid: 'bg-sky-900/30 text-sky-400',
    capitalize: 'bg-violet-900/30 text-violet-400',
    accrual: 'bg-amber-900/30 text-amber-400',
    expense: 'bg-zinc-800/50 text-zinc-400',
  }
  return <span className={`text-xs font-medium px-2 py-0.5 rounded ${colors[treatment] ?? colors.expense}`}>{treatment}</span>
}

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const [invoice, setInvoice] = useState<any>(null)

  useEffect(() => {
    fetch(`/api/invoices/${id}`).then(r => r.json()).then(setInvoice)
  }, [id])

  if (!invoice) return <div className="flex items-center justify-center h-64 text-zinc-500 text-sm">Loading...</div>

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
          { label: 'Vendor', value: invoice.vendor_name ?? invoice.vendor_id },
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

      {/* PO Details */}
      {invoice.purchase_order && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium mb-3">Purchase Order</p>
          <div className="flex items-center gap-6 text-sm">
            <span className="text-zinc-400">PO: <span className="text-zinc-200 font-mono">{invoice.purchase_order.po_number}</span></span>
            <span className="text-zinc-400">Approved: <span className="text-zinc-200 font-mono tabular-nums">${invoice.purchase_order.approved_amount.toLocaleString()}</span></span>
            <span className="text-zinc-400">Date: <span className="text-zinc-200">{invoice.purchase_order.date}</span></span>
            {invoice.purchase_order.approved_amount > 0 && (
              <span className="text-zinc-400">Variance: <span className={`font-mono tabular-nums ${
                Math.abs(invoice.total_amount - invoice.purchase_order.approved_amount) / invoice.purchase_order.approved_amount > 0.10
                  ? 'text-red-400' : 'text-emerald-400'
              }`}>
                {((invoice.total_amount - invoice.purchase_order.approved_amount) / invoice.purchase_order.approved_amount * 100).toFixed(1)}%
              </span></span>
            )}
          </div>
        </div>
      )}

      {/* Service Period */}
      {invoice.service_period_start && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium mb-2">Service Period</p>
          <p className="text-sm text-zinc-300">{invoice.service_period_start} to {invoice.service_period_end}</p>
        </div>
      )}

      {/* Flags */}
      {invoice.flags?.length > 0 && (
        <div className="bg-red-950/30 border border-red-800/40 rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-red-400 font-medium mb-3">Flags</p>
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
          <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Line Items</p>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Amount</th>
              <th>Unit Cost</th>
              <th>Qty</th>
              <th>GL Account</th>
              <th>Treatment</th>
              <th>Service Period</th>
            </tr>
          </thead>
          <tbody>
            {invoice.invoiceLineItems?.map((li: any) => (
              <tr key={li.line_item_id}>
                <td className="text-zinc-300">{li.description}</td>
                <td className="col-mono">${li.amount.toLocaleString()}</td>
                <td className="col-mono text-zinc-500">{li.unit_cost ? `$${li.unit_cost.toLocaleString()}` : '—'}</td>
                <td className="text-zinc-500">{li.quantity ?? '—'}</td>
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
                <td className="text-xs text-zinc-500">
                  {li.service_period_start
                    ? `${li.service_period_start} → ${li.service_period_end}`
                    : '—'
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Approval Records */}
      {invoice.approvalRecords?.length > 0 && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium mb-3">Approval</p>
          {invoice.approvalRecords.map((a: any) => (
            <div key={a.approval_id} className="flex items-center gap-4 text-sm">
              <StatusBadge status={a.status} />
              <span className="text-zinc-400">Approver: <span className="text-zinc-200">{a.required_approver.replace(/_/g, ' ')}</span></span>
              {a.override_reason && <span className="text-xs text-zinc-600">{a.override_reason}</span>}
              {a.decided_at && <span className="text-xs text-zinc-600">Decided: {a.decided_at.slice(0, 19)}</span>}
            </div>
          ))}
        </div>
      )}

      {/* Amortization Schedules */}
      {invoice.amortizationSchedules?.length > 0 && (
        <div className="bg-sky-950/20 border border-sky-800/40 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-sky-800/30">
            <p className="text-xs uppercase tracking-wider text-sky-400 font-medium">Amortization Schedules</p>
          </div>
          {invoice.amortizationSchedules.map((s: any) => (
            <div key={s.schedule_id} className="p-5 border-b border-sky-800/20 last:border-0">
              <div className="flex items-center gap-6 text-sm mb-4">
                <span className="text-zinc-400">Prepaid GL: <span className="font-mono text-sky-300">{s.prepaid_gl_account}</span></span>
                <span className="text-zinc-400">Expense GL: <span className="font-mono text-sky-300">{s.expense_gl_account}</span></span>
                <span className="text-zinc-400">Total: <span className="font-mono text-zinc-200 tabular-nums">${s.total_amount.toLocaleString()}</span></span>
                <span className="text-zinc-400">Monthly: <span className="font-mono text-zinc-200 tabular-nums">${s.monthly_amount.toLocaleString()}</span></span>
                <span className="text-zinc-400">{s.num_months} months</span>
              </div>
              {s.entries?.length > 0 && (
                <div className="grid grid-cols-6 gap-2">
                  {s.entries.map((e: any) => (
                    <div key={e.entry_id} className={`rounded-lg p-2 text-center text-xs ${
                      e.status === 'posted' ? 'bg-emerald-900/20 text-emerald-400' : 'bg-zinc-800/30 text-zinc-500'
                    }`}>
                      <p className="font-mono tabular-nums">{e.period_month.slice(0, 7)}</p>
                      <p className="font-mono tabular-nums mt-0.5">${e.amount.toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Accrual Records */}
      {invoice.accrualRecords?.length > 0 && (
        <div className="bg-amber-950/20 border border-amber-800/40 rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-amber-400 font-medium mb-3">Accrual Records</p>
          <div className="space-y-2">
            {invoice.accrualRecords.map((a: any) => (
              <div key={a.accrual_id} className="flex items-center gap-4 text-sm">
                <StatusBadge status={a.status} />
                <span className="text-zinc-400">GL: <span className="font-mono text-amber-300">{a.gl_account}</span></span>
                <span className="text-zinc-400">Amount: <span className="font-mono text-zinc-200 tabular-nums">${a.amount.toLocaleString()}</span></span>
                <span className="text-zinc-400">Service ended: <span className="text-zinc-300">{a.service_period_end}</span></span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Journal Entries */}
      {invoice.journalEntries?.length > 0 && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-800/60">
            <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Journal Entries</p>
          </div>
          {invoice.journalEntries.map((je: any) => (
            <div key={je.journal_entry_id} className="p-5 border-b border-zinc-800/30 last:border-0">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-mono text-zinc-500">{je.journal_entry_id.slice(0, 8)}</span>
                <StatusBadge status={je.status} />
                <span className="text-xs text-zinc-500 capitalize">{je.entry_type.replace(/_/g, ' ')}</span>
                {je.posted_at && <span className="text-xs text-zinc-600">Posted: {je.posted_at.slice(0, 19)}</span>}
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
