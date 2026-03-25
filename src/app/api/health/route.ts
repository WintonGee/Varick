import { NextRequest, NextResponse } from 'next/server'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export async function GET() {
  const modalUrl = process.env.MODAL_INFERENCE_URL
  return NextResponse.json({
    modal_configured: !!modalUrl,
  })
}

// POST — perform an action: check, deploy, or stop
export async function POST(req: NextRequest) {
  const { action } = await req.json()

  if (action === 'check') {
    const url = process.env.MODAL_INFERENCE_URL
    if (!url) return NextResponse.json({ status: 'not_configured' })
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: 'health check', amount: 1, department: 'test' }),
        signal: AbortSignal.timeout(30000),
      })
      if (res.ok) return NextResponse.json({ status: 'active' })
      return NextResponse.json({ status: 'error', detail: `HTTP ${res.status}` })
    } catch (e) {
      return NextResponse.json({ status: 'inactive', detail: String(e) })
    }
  }

  if (action === 'deploy') {
    try {
      const { stdout, stderr } = await execAsync('python3 -m modal deploy modal/inference.py', { timeout: 120000 })
      return NextResponse.json({ success: true, output: stdout, errors: stderr })
    } catch (e) {
      return NextResponse.json({ success: false, error: String(e) }, { status: 500 })
    }
  }

  if (action === 'stop') {
    try {
      const { stdout, stderr } = await execAsync('python3 -m modal app stop varick-ap-agent', { timeout: 30000 })
      return NextResponse.json({ success: true, output: stdout, errors: stderr })
    } catch (e) {
      return NextResponse.json({ success: false, error: String(e) }, { status: 500 })
    }
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
