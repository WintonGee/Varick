import { NextResponse } from 'next/server'
import { runSeed } from '../../../../seed'  // seed/ lives at project root, not under src/

export async function POST() {
  try {
    await runSeed()
    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
