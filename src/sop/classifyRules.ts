type ClassifyInput = {
  description: string
  amount: number
  unit_cost?: number | null
  service_period_start?: string | null
  service_period_end?: string | null
  department: string
}

type ClassifyResult = {
  gl_account: string
  treatment: 'expense' | 'prepaid' | 'capitalize' | 'accrual'
  confidence: number
}

function monthsBetween(start: string, end: string): number {
  const s = new Date(start), e = new Date(end)
  return Math.round((e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth()))
}

function isAnnualPrepaid(input: ClassifyInput): boolean {
  if (!input.service_period_start || !input.service_period_end) return false
  return monthsBetween(input.service_period_start, input.service_period_end) > 1
}

const desc = (input: ClassifyInput) => input.description.toLowerCase()

export function classifyByRules(input: ClassifyInput): ClassifyResult {
  const d = desc(input)
  const unitCost = input.unit_cost ?? input.amount

  // Priority 1: Physical goods — office supplies, stationery, toner, branded merch
  if (/office supplies|stationery|toner|printer|envelopes|\bpaper\b|\bpens\b/i.test(d)) {
    return { gl_account: '5000', treatment: 'expense', confidence: 0.9 }
  }
  if (/branded|t-shirts|swag|merch|gift bags/i.test(d)) {
    return { gl_account: '5000', treatment: 'expense', confidence: 0.9 }
  }
  if (/brochures|printing|rush print/i.test(d)) {
    return { gl_account: '5050', treatment: 'expense', confidence: 0.85 }
  }

  // Priority 2: Equipment — unit cost threshold
  if (/server|macbook|laptop|monitor|keyboard|tablet|rack|switch|storage array|dell poweredge/i.test(d)) {
    if (unitCost >= 5000) {
      return { gl_account: '1500', treatment: 'capitalize', confidence: 0.9 }
    }
    return { gl_account: '5110', treatment: 'expense', confidence: 0.9 }
  }

  // Priority 3: Software & SaaS
  if (/software|saas|subscription|license|platform license|api access/i.test(d)) {
    if (isAnnualPrepaid(input)) {
      return { gl_account: '1310', treatment: 'prepaid', confidence: 0.9 }
    }
    return { gl_account: '5010', treatment: 'expense', confidence: 0.85 }
  }

  // Priority 4: Cloud hosting & infrastructure
  if (/aws|cloud|hosting|infrastructure|gcp|azure|reserved instance/i.test(d)) {
    if (isAnnualPrepaid(input)) {
      return { gl_account: '1300', treatment: 'prepaid', confidence: 0.9 }
    }
    return { gl_account: '5020', treatment: 'expense', confidence: 0.85 }
  }

  // Priority 5: Professional services
  if (/patent|litigation|regulatory|compliance|contract review|ip defense|legal/i.test(d)) {
    return { gl_account: '5030', treatment: 'expense', confidence: 0.85 }
  }
  if (/consulting|advisory|strategy|assessment|business analysis|placement fee|recruiting/i.test(d)) {
    return { gl_account: '5040', treatment: 'expense', confidence: 0.85 }
  }

  // Priority 6: Marketing & advertising
  if (/ad campaign|digital ad|sponsored|conference booth|sponsorship|brand identity|redesign/i.test(d)) {
    return { gl_account: '5050', treatment: 'expense', confidence: 0.85 }
  }

  // Priority 7: Other categories
  if (/flight|hotel|travel|offsite|meals|entertainment|catering/i.test(d)) {
    return { gl_account: '5060', treatment: 'expense', confidence: 0.85 }
  }
  if (/cleaning|hvac|maintenance|repair|facilities|renovation|conversion|demolition/i.test(d)) {
    return { gl_account: '5070', treatment: 'expense', confidence: 0.85 }
  }
  if (/conference registration|training|workshop|course/i.test(d)) {
    return { gl_account: '5080', treatment: 'expense', confidence: 0.85 }
  }
  if (/internet|phone|telecom|sms|twilio|domain|ssl|certificate/i.test(d)) {
    return { gl_account: '5090', treatment: 'expense', confidence: 0.85 }
  }
  if (/insurance/i.test(d)) {
    if (isAnnualPrepaid(input)) {
      return { gl_account: '1320', treatment: 'prepaid', confidence: 0.9 }
    }
    return { gl_account: '5100', treatment: 'expense', confidence: 0.85 }
  }
  if (/hot desk|coworking|wework|desk membership/i.test(d)) {
    return { gl_account: '5070', treatment: 'expense', confidence: 0.8 }
  }

  // Fallback — couldn't classify
  return { gl_account: '5000', treatment: 'expense', confidence: 0.3 }
}
