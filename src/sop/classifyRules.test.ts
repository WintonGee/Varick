import { describe, it, expect } from 'vitest'
import { classifyByRules } from './classifyRules'

describe('classifyByRules', () => {
  it('classifies branded merch as 5000 even for Marketing', () => {
    const r = classifyByRules({ description: 'Branded company t-shirts (500 units)', amount: 2000, department: 'Marketing' })
    expect(r.gl_account).toBe('5000')
  })

  it('classifies annual software license as prepaid 1310', () => {
    const r = classifyByRules({
      description: 'Annual Platform License (Jan–Dec 2026)', amount: 24000, unit_cost: 24000,
      service_period_start: '2026-01-01', service_period_end: '2026-12-31', department: 'Engineering'
    })
    expect(r.gl_account).toBe('1310')
    expect(r.treatment).toBe('prepaid')
  })

  it('classifies server >= $5K as capitalize 1500', () => {
    const r = classifyByRules({ description: 'Dell PowerEdge R760 Server', amount: 8500, unit_cost: 8500, department: 'Engineering' })
    expect(r.gl_account).toBe('1500')
    expect(r.treatment).toBe('capitalize')
  })

  it('classifies MacBooks < $5K unit cost as 5110', () => {
    const r = classifyByRules({ description: 'MacBook Pro 14" (3x $1,800)', amount: 5400, unit_cost: 1800, department: 'Engineering' })
    expect(r.gl_account).toBe('5110')
    expect(r.treatment).toBe('expense')
  })

  it('classifies annual AWS as prepaid 1300', () => {
    const r = classifyByRules({
      description: 'AWS Reserved Instances Annual (Feb 26–Jan 27)', amount: 36000,
      service_period_start: '2026-02-01', service_period_end: '2027-01-31', department: 'Engineering'
    })
    expect(r.gl_account).toBe('1300')
    expect(r.treatment).toBe('prepaid')
  })

  it('classifies patent filing as legal 5030', () => {
    const r = classifyByRules({ description: 'Patent filing & prosecution', amount: 4500, department: 'Legal' })
    expect(r.gl_account).toBe('5030')
  })

  it('classifies regulatory compliance as 5030', () => {
    const r = classifyByRules({ description: 'Regulatory compliance review & advisory', amount: 3200, department: 'Legal' })
    expect(r.gl_account).toBe('5030')
  })

  it('classifies ad campaign as marketing 5050', () => {
    const r = classifyByRules({ description: 'Q1 digital ad campaign management', amount: 15000, department: 'Marketing' })
    expect(r.gl_account).toBe('5050')
  })

  it('classifies conference booth as marketing 5050', () => {
    const r = classifyByRules({ description: 'Conference booth rental – Mar 2026', amount: 5000, department: 'Marketing' })
    expect(r.gl_account).toBe('5050')
  })

  it('classifies travel as 5060', () => {
    const r = classifyByRules({ description: 'Travel expenses – Dec 2025 on-site visits', amount: 1200, department: 'Operations' })
    expect(r.gl_account).toBe('5060')
  })

  it('classifies office supplies as 5000', () => {
    const r = classifyByRules({ description: 'Office supplies – Q1 restock', amount: 500, department: 'Operations' })
    expect(r.gl_account).toBe('5000')
  })
})
