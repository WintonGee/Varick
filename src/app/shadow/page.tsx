'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Shadow Mode</h1>
        <Button onClick={processAll} disabled={processing} variant="outline">
          {processing ? 'Processing...' : 'Process All Shadow Invoices'}
        </Button>
      </div>
      <p className="text-sm text-gray-400">10 unlabeled invoices — proposals generated without posting. For human review.</p>
      <table className="w-full text-sm">
        <thead className="text-gray-400 border-b border-gray-800">
          <tr>
            <th className="text-left py-2">Invoice</th>
            <th className="text-left py-2">Vendor</th>
            <th className="text-left py-2">Amount</th>
            <th className="text-left py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv: any) => (
            <tr key={inv.invoice_id} className="border-b border-gray-900 hover:bg-gray-900">
              <td className="py-2">{inv.invoice_id}</td>
              <td className="py-2">{inv.vendor_id}</td>
              <td className="py-2">${inv.total_amount.toLocaleString()}</td>
              <td className="py-2"><Badge variant="outline">{inv.status}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
