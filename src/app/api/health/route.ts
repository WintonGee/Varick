import { NextResponse } from 'next/server'

export async function GET() {
  const modalUrl = process.env.MODAL_INFERENCE_URL
  return NextResponse.json({
    modal_configured: !!modalUrl,
    modal_url: modalUrl ? modalUrl.replace(/\/\/(.+?)--/, '//*--') : null, // mask username
  })
}
