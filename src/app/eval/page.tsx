'use client'
import { useEffect, useState } from 'react'

export default function EvalPage() {
  const [runs, setRuns] = useState<any[]>([])

  useEffect(() => {
    fetch('/api/eval').then(r => r.json()).then(setRuns)
  }, [])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Eval Results</h1>
      <p className="text-sm text-gray-400">Accuracy measured against 6 labeled invoices. Run eval from the Dashboard.</p>
      {runs.length === 0 && <p className="text-gray-500">No eval runs yet. Click "Run Eval" on the Dashboard.</p>}
      <div className="space-y-3">
        {runs.map((run: any) => (
          <div key={run.run_id} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-gray-500">{run.run_id}</span>
              <span className="text-xl font-bold">{(run.accuracy * 100).toFixed(1)}%</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-sm">
              {Object.entries(run.breakdown ?? {}).map(([k, v]: any) => (
                <div key={k} className="text-gray-400">
                  {k}: <span className="text-white">{(v * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
