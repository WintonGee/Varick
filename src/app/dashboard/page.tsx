'use client'
import { useEffect, useState, useCallback } from 'react'

type Stats = { total: number; pending: number; posted: number; flagged: number; pendingApproval: number; shadow: number }

function StatusDot({ color }: { color: string }) {
  return <div className={`w-2 h-2 rounded-full ${color}`} />
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats>({ total: 0, pending: 0, posted: 0, flagged: 0, pendingApproval: 0, shadow: 0 })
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
      })
    } catch {}
  }, [])

  useEffect(() => { loadStats() }, [loadStats])

  const showMessage = (text: string, type: 'success' | 'info' = 'success') => {
    setMessage({ text, type })
    setTimeout(() => setMessage(null), 3000)
  }

  const seed = async () => {
    setSeeding(true)
    await fetch('/api/seed', { method: 'POST' })
    await loadStats()
    setSeeding(false)
    showMessage('Database seeded successfully')
  }

  const retrain = async () => {
    setRetraining(true)
    await fetch('/api/retrain', { method: 'POST' })
    setRetraining(false)
    showMessage('Retrain job triggered on Modal', 'info')
  }

  const runEval = async () => {
    setEvaling(true)
    const res = await fetch('/api/eval', { method: 'POST' })
    const data = await res.json()
    setLastEval(data)
    setEvaling(false)
  }

  const statCards = [
    { label: 'Total Invoices', value: stats.total, color: 'text-zinc-100' },
    { label: 'Pending', value: stats.pending, color: 'text-zinc-400' },
    { label: 'Posted', value: stats.posted, color: 'text-emerald-400' },
    { label: 'Flagged', value: stats.flagged, color: 'text-red-400' },
    { label: 'Awaiting Approval', value: stats.pendingApproval, color: 'text-amber-400' },
    { label: 'Shadow Mode', value: stats.shadow, color: 'text-violet-400' },
  ]

  return (
    <div className="space-y-8 max-w-5xl">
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

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-4">
        {statCards.map(card => (
          <div key={card.label} className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5">
            <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">{card.label}</p>
            <p className={`text-3xl font-mono font-medium mt-2 tabular-nums ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div>
        <h2 className="text-xs uppercase tracking-wider text-zinc-500 font-medium mb-3">Actions</h2>
        <div className="grid grid-cols-3 gap-4">
          <button
            onClick={seed}
            disabled={seeding}
            className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5 text-left hover:border-zinc-700 hover:bg-zinc-800/40 transition-all disabled:opacity-50 group"
          >
            <div className="flex items-center gap-2 mb-2">
              <StatusDot color="bg-amber-400" />
              <span className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Database</span>
            </div>
            <p className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100">
              {seeding ? 'Seeding...' : 'Seed Database'}
            </p>
            <p className="text-xs text-zinc-600 mt-1">Populate vendors, POs, invoices</p>
          </button>

          <button
            onClick={retrain}
            disabled={retraining}
            className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5 text-left hover:border-zinc-700 hover:bg-zinc-800/40 transition-all disabled:opacity-50 group"
          >
            <div className="flex items-center gap-2 mb-2">
              <StatusDot color="bg-violet-400" />
              <span className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Model</span>
            </div>
            <p className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100">
              {retraining ? 'Retraining...' : 'Retrain Model'}
            </p>
            <p className="text-xs text-zinc-600 mt-1">LoRA fine-tune on Modal A10G</p>
          </button>

          <button
            onClick={runEval}
            disabled={evaling}
            className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5 text-left hover:border-zinc-700 hover:bg-zinc-800/40 transition-all disabled:opacity-50 group"
          >
            <div className="flex items-center gap-2 mb-2">
              <StatusDot color="bg-emerald-400" />
              <span className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Evaluation</span>
            </div>
            <p className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100">
              {evaling ? 'Running...' : 'Run Eval'}
            </p>
            <p className="text-xs text-zinc-600 mt-1">Test against 6 labeled invoices</p>
          </button>
        </div>
      </div>

      {/* Eval Results */}
      {lastEval && (
        <div className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Latest Eval Results</h2>
            <span className="text-3xl font-mono font-medium text-emerald-400 tabular-nums">
              {(lastEval.accuracy * 100).toFixed(1)}%
            </span>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {Object.entries(lastEval.breakdown).map(([key, value]) => (
              <div key={key} className="bg-zinc-800/30 rounded-lg p-3">
                <p className="text-xs text-zinc-500 capitalize">{key.replace(/_/g, ' ')}</p>
                <p className="text-lg font-mono font-medium text-zinc-200 mt-1 tabular-nums">{(value * 100).toFixed(1)}%</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
