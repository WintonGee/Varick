'use client'
import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'

type Stats = { total: number; pending: number; posted: number; flagged: number; pendingApproval: number; shadow: number; live: number }
type RecentInvoice = { invoice_id: string; vendor_id: string; department: string; total_amount: number; status: string; mode: string }

function StatusBadge({ status }: { status: string }) {
  return <span className={`status-${status} text-[10px] font-medium px-2 py-0.5 rounded inline-block`}>{status.replace(/_/g, ' ')}</span>
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats>({ total: 0, pending: 0, posted: 0, flagged: 0, pendingApproval: 0, shadow: 0, live: 0 })
  const [recent, setRecent] = useState<RecentInvoice[]>([])
  const [seeding, setSeeding] = useState(false)
  const [retraining, setRetraining] = useState(false)
  const [evaling, setEvaling] = useState(false)
  const [lastEval, setLastEval] = useState<{ accuracy: number; breakdown: Record<string, number> } | null>(null)
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'info' } | null>(null)

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch('/api/invoices')
      const invoices = await res.json()
      if (!Array.isArray(invoices)) return
      setStats({
        total: invoices.length,
        pending: invoices.filter((i: any) => i.status === 'pending').length,
        posted: invoices.filter((i: any) => i.status === 'posted').length,
        flagged: invoices.filter((i: any) => i.status === 'flagged').length,
        pendingApproval: invoices.filter((i: any) => i.status === 'pending_approval').length,
        shadow: invoices.filter((i: any) => i.mode === 'shadow').length,
        live: invoices.filter((i: any) => i.mode === 'live').length,
      })
      // Show recently changed invoices (non-pending first, then pending)
      const sorted = [...invoices].sort((a: any, b: any) => {
        if (a.status === 'pending' && b.status !== 'pending') return 1
        if (a.status !== 'pending' && b.status === 'pending') return -1
        return 0
      })
      setRecent(sorted.slice(0, 5))
    } catch {}
  }, [])

  useEffect(() => { loadStats() }, [loadStats])

  const showMessage = (text: string, type: 'success' | 'info' = 'success') => {
    setMessage({ text, type })
    setTimeout(() => setMessage(null), 4000)
  }

  const seed = async () => {
    setSeeding(true)
    await fetch('/api/seed', { method: 'POST' })
    await loadStats()
    setSeeding(false)
    showMessage('Database seeded with 16 invoices, 16 vendors, 15 POs, 18 GL accounts')
  }

  const retrain = async () => {
    setRetraining(true)
    await fetch('/api/retrain', { method: 'POST' })
    setRetraining(false)
    showMessage('LoRA fine-tuning job triggered on Modal A10G', 'info')
  }

  const runEval = async () => {
    setEvaling(true)
    const res = await fetch('/api/eval', { method: 'POST' })
    const data = await res.json()
    setLastEval(data)
    setEvaling(false)
  }

  const pipelineSteps = [
    { num: '1', label: 'PO Match', desc: '10% tolerance check' },
    { num: '2', label: 'GL Classify', desc: 'LLM line-item parsing' },
    { num: '3', label: 'Prepaid / Accrual', desc: 'Date-based recognition' },
    { num: '4', label: 'Approval', desc: 'Rule-based routing' },
    { num: '5', label: 'Post', desc: 'Journal entries' },
  ]

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-zinc-100 tracking-tight">Dashboard</h1>
        <p className="text-sm text-zinc-500 mt-1">AP pipeline overview and controls</p>
      </div>

      {/* Toast */}
      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm font-medium border transition-all ${
          message.type === 'success'
            ? 'bg-emerald-900/30 text-emerald-300 border-emerald-700/40'
            : 'bg-sky-900/30 text-sky-300 border-sky-700/40'
        }`}>
          {message.text}
        </div>
      )}

      {/* Pipeline Overview — horizontal steps */}
      <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-5">
        <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium mb-4">Pipeline Steps</p>
        <div className="flex items-center gap-1">
          {pipelineSteps.map((step, i) => (
            <div key={step.num} className="flex items-center flex-1">
              <div className="flex-1 bg-zinc-800/40 rounded-lg p-3 text-center group hover:bg-zinc-800/60 transition-colors">
                <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-400 text-[10px] font-mono font-bold mb-1.5">
                  {step.num}
                </div>
                <p className="text-xs font-medium text-zinc-300">{step.label}</p>
                <p className="text-[10px] text-zinc-600 mt-0.5">{step.desc}</p>
              </div>
              {i < pipelineSteps.length - 1 && (
                <div className="text-zinc-700 px-1 text-xs shrink-0">&rarr;</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Stats + Recent side by side */}
      <div className="grid grid-cols-5 gap-4">
        {/* Stats */}
        <div className="col-span-3 space-y-4">
          <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Stats</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Live Invoices', value: stats.live, color: 'text-zinc-100', accent: 'border-l-emerald-500/50' },
              { label: 'Pending', value: stats.pending, color: 'text-zinc-400', accent: 'border-l-zinc-600/50' },
              { label: 'Posted', value: stats.posted, color: 'text-emerald-400', accent: 'border-l-emerald-500/50' },
              { label: 'Flagged', value: stats.flagged, color: 'text-red-400', accent: 'border-l-red-500/50' },
              { label: 'Awaiting Approval', value: stats.pendingApproval, color: 'text-amber-400', accent: 'border-l-amber-500/50' },
              { label: 'Shadow Mode', value: stats.shadow, color: 'text-violet-400', accent: 'border-l-violet-500/50' },
            ].map(card => (
              <div key={card.label} className={`bg-zinc-900/50 border border-zinc-800/60 border-l-2 ${card.accent} rounded-lg p-4`}>
                <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">{card.label}</p>
                <p className={`text-2xl font-mono font-medium mt-1 tabular-nums ${card.color}`}>{card.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Recent Invoices</p>
            <Link href="/invoices" className="text-[10px] text-zinc-600 hover:text-zinc-400 transition-colors">View all &rarr;</Link>
          </div>
          <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl overflow-hidden">
            {recent.length === 0 ? (
              <div className="p-6 text-center text-zinc-600 text-xs">No invoices yet. Seed the database first.</div>
            ) : (
              <div className="divide-y divide-zinc-800/50">
                {recent.map(inv => (
                  <Link href={`/invoices/${inv.invoice_id}`} key={inv.invoice_id} className="flex items-center justify-between px-4 py-3 hover:bg-zinc-800/20 transition-colors">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-medium text-amber-400/80">{inv.invoice_id}</span>
                      <span className="text-xs text-zinc-500">{inv.vendor_id.replace('vendor-', '')}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">${inv.total_amount.toLocaleString()}</span>
                      <StatusBadge status={inv.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div>
        <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium mb-3">Actions</p>
        <div className="grid grid-cols-3 gap-4">
          <button
            onClick={seed}
            disabled={seeding}
            className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5 text-left hover:border-amber-500/20 hover:bg-zinc-800/30 transition-all disabled:opacity-50 group"
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Database</span>
            </div>
            <p className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100">
              {seeding ? 'Seeding...' : 'Seed Database'}
            </p>
            <p className="text-xs text-zinc-600 mt-1">16 invoices, 16 vendors, 15 POs, 18 GL codes</p>
          </button>

          <button
            onClick={retrain}
            disabled={retraining}
            className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5 text-left hover:border-violet-500/20 hover:bg-zinc-800/30 transition-all disabled:opacity-50 group"
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-violet-400" />
              <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Model</span>
            </div>
            <p className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100">
              {retraining ? 'Retraining...' : 'Retrain Model'}
            </p>
            <p className="text-xs text-zinc-600 mt-1">LoRA fine-tune on Modal A10G GPU</p>
          </button>

          <button
            onClick={runEval}
            disabled={evaling}
            className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5 text-left hover:border-emerald-500/20 hover:bg-zinc-800/30 transition-all disabled:opacity-50 group"
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Evaluation</span>
            </div>
            <p className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100">
              {evaling ? 'Running...' : 'Run Eval'}
            </p>
            <p className="text-xs text-zinc-600 mt-1">Test accuracy against 6 labeled invoices</p>
          </button>
        </div>
      </div>

      {/* Eval Results */}
      {lastEval && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Latest Eval Results</p>
            <span className={`text-3xl font-mono font-medium tabular-nums ${
              lastEval.accuracy >= 0.8 ? 'text-emerald-400' :
              lastEval.accuracy >= 0.5 ? 'text-amber-400' : 'text-red-400'
            }`}>
              {(lastEval.accuracy * 100).toFixed(1)}%
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(lastEval.breakdown).map(([key, value]) => (
              <div key={key} className="bg-zinc-800/30 rounded-lg p-3">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">{key.replace(/_/g, ' ')}</p>
                <p className="text-lg font-mono font-medium text-zinc-200 mt-1 tabular-nums">{(value * 100).toFixed(1)}%</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
