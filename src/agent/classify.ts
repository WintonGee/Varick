export type ClassificationRequest = {
  description: string
  amount: number
  unit_cost?: number | null
  service_period_start?: string | null
  service_period_end?: string | null
  department: string
}

export type ClassificationResponse = {
  gl_account: string
  treatment: 'expense' | 'prepaid' | 'capitalize' | 'accrual'
  confidence: number
}

export async function classifyLineItem(req: ClassificationRequest): Promise<ClassificationResponse> {
  const url = process.env.MODAL_INFERENCE_URL
  if (!url) throw new Error('MODAL_INFERENCE_URL is not set')

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Modal inference failed: ${res.status} — ${text}`)
  }

  return res.json() as Promise<ClassificationResponse>
}
