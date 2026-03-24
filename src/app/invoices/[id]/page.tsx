'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const [invoice, setInvoice] = useState<any>(null)

  useEffect(() => {
    fetch(`/api/invoices/${id}`).then(r => r.json()).then(setInvoice)
  }, [id])

  if (!invoice) return <div className="text-gray-400">Loading...</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold">{invoice.invoice_id}</h1>
        <Badge>{invoice.status}</Badge>
        <Badge variant="outline">{invoice.mode}</Badge>
      </div>

      <div className="grid grid-cols-3 gap-4 text-sm text-gray-400">
        <div>Vendor: <span className="text-white">{invoice.vendor_id}</span></div>
        <div>Department: <span className="text-white">{invoice.department}</span></div>
        <div>Total: <span className="text-white">${invoice.total_amount.toLocaleString()}</span></div>
      </div>

      {invoice.flags?.length > 0 && (
        <Card className="bg-red-950 border-red-800">
          <CardHeader><CardTitle className="text-red-400">Flags</CardTitle></CardHeader>
          <CardContent className="space-y-1">
            {invoice.flags.map((f: any) => <p key={f.flag_id} className="text-sm">{f.reason}: {f.details}</p>)}
          </CardContent>
        </Card>
      )}

      <Card className="bg-gray-900 border-gray-800">
        <CardHeader><CardTitle>Line Items</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead className="text-gray-400">
              <tr>
                <th className="text-left py-1">Description</th>
                <th className="text-left py-1">Amount</th>
                <th className="text-left py-1">GL Account</th>
                <th className="text-left py-1">Treatment</th>
              </tr>
            </thead>
            <tbody>
              {invoice.invoiceLineItems?.map((li: any) => (
                <tr key={li.line_item_id} className="border-t border-gray-800">
                  <td className="py-1">{li.description}</td>
                  <td className="py-1">${li.amount.toLocaleString()}</td>
                  <td className="py-1">{li.gl_account ?? <span className="text-gray-500">pending</span>}</td>
                  <td className="py-1">{li.treatment ?? <span className="text-gray-500">pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
