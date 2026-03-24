'use client'
import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default function DashboardPage() {
  const [seeding, setSeeding] = useState(false)
  const [retraining, setRetraining] = useState(false)
  const [evaling, setEvaling] = useState(false)
  const [lastEval, setLastEval] = useState<{ accuracy: number; breakdown: Record<string, number> } | null>(null)

  const seed = async () => {
    setSeeding(true)
    await fetch('/api/seed', { method: 'POST' })
    setSeeding(false)
    alert('Database seeded.')
  }

  const retrain = async () => {
    setRetraining(true)
    await fetch('/api/retrain', { method: 'POST' })
    setRetraining(false)
    alert('Retrain job triggered on Modal.')
  }

  const runEval = async () => {
    setEvaling(true)
    const res = await fetch('/api/eval', { method: 'POST' })
    const data = await res.json()
    setLastEval(data)
    setEvaling(false)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="flex gap-3">
        <Button onClick={seed} disabled={seeding} variant="outline">
          {seeding ? 'Seeding...' : 'Seed Database'}
        </Button>
        <Button onClick={retrain} disabled={retraining} variant="outline">
          {retraining ? 'Retraining...' : 'Retrain Model'}
        </Button>
        <Button onClick={runEval} disabled={evaling} variant="outline">
          {evaling ? 'Running...' : 'Run Eval'}
        </Button>
      </div>

      {lastEval && (
        <Card>
          <CardHeader>
            <CardTitle>Latest Eval Results</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{(lastEval.accuracy * 100).toFixed(1)}% overall</p>
            <div className="mt-2 space-y-1 text-sm text-gray-400">
              {Object.entries(lastEval.breakdown).map(([k, v]) => (
                <p key={k}>{k}: {(v * 100).toFixed(1)}%</p>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
