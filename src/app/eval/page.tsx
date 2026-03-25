'use client'
import { useEffect, useState } from 'react'

export default function EvalPage() {
  const [runs, setRuns] = useState<any[]>([])

  useEffect(() => {
    fetch('/api/eval').then(r => r.json()).then(data => {
      if (Array.isArray(data)) setRuns(data)
    })
  }, [])

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-100 tracking-tight">Eval Results</h1>
        <p className="text-sm text-zinc-500 mt-1">Accuracy measured against 6 labeled invoices. Run eval from the Dashboard.</p>
      </div>

      {runs.length === 0 && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-12 text-center">
          <p className="text-zinc-600 text-sm">No eval runs yet. Click &ldquo;Run Eval&rdquo; on the Dashboard.</p>
        </div>
      )}

      <div className="space-y-4">
        {runs.map((run: any, i: number) => (
          <div key={run.run_id} className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Run #{runs.length - i}</span>
                <span className="font-mono text-[10px] text-zinc-600">{run.run_id.slice(0, 8)}</span>
              </div>
              <div className="text-right">
                <span className={`text-3xl font-mono font-medium tabular-nums ${
                  run.accuracy >= 0.8 ? 'text-emerald-400' :
                  run.accuracy >= 0.5 ? 'text-amber-400' : 'text-red-400'
                }`}>
                  {(run.accuracy * 100).toFixed(1)}%
                </span>
              </div>
            </div>
            {run.breakdown && (
              <div className="grid grid-cols-3 gap-3">
                {Object.entries(run.breakdown).map(([key, value]: any) => (
                  <div key={key} className="bg-zinc-800/30 rounded-lg p-3">
                    <p className="text-xs text-zinc-500 capitalize">{key.replace(/_/g, ' ')}</p>
                    <p className="text-lg font-mono font-medium text-zinc-200 mt-1 tabular-nums">{(value * 100).toFixed(1)}%</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
