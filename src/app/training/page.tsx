'use client'
import { useEffect, useState } from 'react'

type TrainingData = {
  corrections: Array<{
    correction_id: string
    line_item_id: string
    original_gl: string
    corrected_gl: string
    original_treatment: string | null
    corrected_treatment: string | null
    error_pattern: string | null
    notes: string | null
    created_at: string
  }>
  totalCorrections: number
  nextRetrainAt: number
  evalRuns: Array<{ run_id: string; accuracy: number; total_checks: number; correct_checks: number }>
  patternCounts: Record<string, number>
  trainingDataSize: number
}

export default function TrainingPage() {
  const [data, setData] = useState<TrainingData | null>(null)
  const [retraining, setRetraining] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const load = async () => {
    const res = await fetch('/api/training')
    setData(await res.json())
  }

  useEffect(() => { load() }, [])

  const retrain = async () => {
    setRetraining(true)
    await fetch('/api/retrain', { method: 'POST' })
    setRetraining(false)
    setMessage('Retrain job triggered on Modal')
    setTimeout(() => setMessage(null), 4000)
  }

  if (!data) return <div className="text-zinc-500 text-sm p-8">Loading...</div>

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-100 tracking-tight">Training</h1>
        <p className="text-sm text-zinc-500 mt-1">LoRA fine-tuning data, corrections, and model accuracy history</p>
      </div>

      {message && (
        <div className="px-4 py-3 rounded-lg text-sm font-medium border bg-sky-900/30 text-sky-300 border-sky-700/40">
          {message}
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-zinc-900/50 border border-zinc-800/60 border-l-2 border-l-violet-500/50 rounded-lg p-4">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Base Training Data</p>
          <p className="text-2xl font-mono font-medium mt-1 tabular-nums text-violet-400">{data.trainingDataSize}</p>
          <p className="text-[10px] text-zinc-600 mt-1">synthetic examples</p>
        </div>
        <div className="bg-zinc-900/50 border border-zinc-800/60 border-l-2 border-l-amber-500/50 rounded-lg p-4">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Corrections</p>
          <p className="text-2xl font-mono font-medium mt-1 tabular-nums text-amber-400">{data.totalCorrections}</p>
          <p className="text-[10px] text-zinc-600 mt-1">human-submitted fixes</p>
        </div>
        <div className="bg-zinc-900/50 border border-zinc-800/60 border-l-2 border-l-sky-500/50 rounded-lg p-4">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Next Auto-Retrain</p>
          <p className="text-2xl font-mono font-medium mt-1 tabular-nums text-sky-400">{data.nextRetrainAt}</p>
          <p className="text-[10px] text-zinc-600 mt-1">corrections until trigger</p>
        </div>
        <div className="bg-zinc-900/50 border border-zinc-800/60 border-l-2 border-l-emerald-500/50 rounded-lg p-4">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Eval Runs</p>
          <p className="text-2xl font-mono font-medium mt-1 tabular-nums text-emerald-400">{data.evalRuns.length}</p>
          <p className="text-[10px] text-zinc-600 mt-1">accuracy measurements</p>
        </div>
      </div>

      {/* Retrain Button */}
      <div className="flex items-center gap-4">
        <button
          onClick={retrain}
          disabled={retraining}
          className="text-xs font-medium px-5 py-2.5 rounded-lg bg-violet-500/15 text-violet-400 border border-violet-500/25 hover:bg-violet-500/25 hover:border-violet-500/40 transition-all disabled:opacity-40"
        >
          {retraining ? 'Retraining...' : 'Retrain Model Now'}
        </button>
        <p className="text-xs text-zinc-600">
          Runs LoRA fine-tuning on Modal A10G GPU with {data.trainingDataSize} base examples + {data.totalCorrections} corrections
        </p>
      </div>

      {/* Accuracy History */}
      {data.evalRuns.length > 0 && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-6">
          <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium mb-4">Accuracy History</p>
          <div className="space-y-3">
            {data.evalRuns.map((run, i) => (
              <div key={run.run_id} className="flex items-center gap-4">
                <span className="text-xs text-zinc-600 w-16">Run #{data.evalRuns.length - i}</span>
                <div className="flex-1 h-2 bg-zinc-800/60 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      run.accuracy >= 0.8 ? 'bg-emerald-500' :
                      run.accuracy >= 0.5 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${run.accuracy * 100}%` }}
                  />
                </div>
                <span className={`text-sm font-mono font-medium tabular-nums w-16 text-right ${
                  run.accuracy >= 0.8 ? 'text-emerald-400' :
                  run.accuracy >= 0.5 ? 'text-amber-400' : 'text-red-400'
                }`}>
                  {(run.accuracy * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-zinc-600 w-20">{run.correct_checks}/{run.total_checks} checks</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error Patterns */}
      {Object.keys(data.patternCounts).length > 0 && (
        <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl p-6">
          <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium mb-4">Common Misclassifications</p>
          <div className="space-y-2">
            {Object.entries(data.patternCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([pattern, count]) => (
                <div key={pattern} className="flex items-center justify-between py-2 border-b border-zinc-800/30 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs bg-red-900/20 text-red-400 px-2 py-0.5 rounded">{pattern.split(' → ')[0]}</span>
                    <span className="text-zinc-600 text-xs">→</span>
                    <span className="font-mono text-xs bg-emerald-900/20 text-emerald-400 px-2 py-0.5 rounded">{pattern.split(' → ')[1]}</span>
                  </div>
                  <span className="text-xs text-zinc-500 font-mono">{count}x</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Corrections Log */}
      <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800/60 flex items-center justify-between">
          <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Corrections Log</p>
          <span className="text-[10px] text-zinc-600">{data.totalCorrections} total</span>
        </div>
        {data.corrections.length === 0 ? (
          <div className="p-8 text-center text-zinc-600 text-sm">
            No corrections yet. Submit corrections from the invoice detail page when the model classifies a line item incorrectly.
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Line Item</th>
                <th>Original GL</th>
                <th>Corrected GL</th>
                <th>Treatment Change</th>
                <th>Notes</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {data.corrections.map(c => (
                <tr key={c.correction_id}>
                  <td className="font-mono text-xs text-zinc-400">{c.line_item_id}</td>
                  <td>
                    <span className="font-mono text-xs bg-red-900/20 text-red-400 px-2 py-0.5 rounded">{c.original_gl}</span>
                  </td>
                  <td>
                    <span className="font-mono text-xs bg-emerald-900/20 text-emerald-400 px-2 py-0.5 rounded">{c.corrected_gl}</span>
                  </td>
                  <td className="text-xs text-zinc-500">
                    {c.original_treatment && c.corrected_treatment
                      ? `${c.original_treatment} → ${c.corrected_treatment}`
                      : '—'
                    }
                  </td>
                  <td className="text-xs text-zinc-500">{c.notes || '—'}</td>
                  <td className="text-xs text-zinc-600 font-mono">{c.created_at?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
