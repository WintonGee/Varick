'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const STATUS_COLORS: Record<string, string> = {
  pending: 'secondary', po_matched: 'secondary', classified: 'secondary',
  pending_approval: 'warning', approved: 'default', denied: 'destructive',
  posted: 'default', flagged: 'destructive',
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

  const process = async (id: string) => {
    setProcessing(id)
    await fetch('/api/process', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invoice_id: id }) })
    await load()
    setProcessing(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Invoices</h1>
        <div className="flex gap-2">
          {['', 'live', 'dry_run', 'shadow'].map(m => (
            <Button key={m} size="sm" variant={modeFilter === m ? 'default' : 'outline'} onClick={() => setModeFilter(m)}>
              {m || 'All'}
            </Button>
          ))}
        </div>
      </div>

      <table className="w-full text-sm">
        <thead className="text-gray-400 border-b border-gray-800">
          <tr>
            <th className="text-left py-2">Invoice</th>
            <th className="text-left py-2">Vendor</th>
            <th className="text-left py-2">Dept</th>
            <th className="text-left py-2">Amount</th>
            <th className="text-left py-2">Mode</th>
            <th className="text-left py-2">Status</th>
            <th className="text-left py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv: any) => (
            <tr key={inv.invoice_id} className="border-b border-gray-900 hover:bg-gray-900">
              <td className="py-2"><Link href={`/invoices/${inv.invoice_id}`} className="text-blue-400 hover:underline">{inv.invoice_id}</Link></td>
              <td className="py-2">{inv.vendor_id}</td>
              <td className="py-2">{inv.department}</td>
              <td className="py-2">${inv.total_amount.toLocaleString()}</td>
              <td className="py-2"><Badge variant="outline">{inv.mode}</Badge></td>
              <td className="py-2"><Badge>{inv.status}</Badge></td>
              <td className="py-2">
                {inv.status === 'pending' && (
                  <Button size="sm" disabled={processing === inv.invoice_id} onClick={() => process(inv.invoice_id)}>
                    {processing === inv.invoice_id ? 'Processing...' : 'Process'}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
