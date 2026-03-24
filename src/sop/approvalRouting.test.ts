import { describe, it, expect } from 'vitest'
import { getApprovalRoute } from './approvalRouting'

describe('getApprovalRoute', () => {
  it('auto-approves invoices at or under $1K', () => {
    const r = getApprovalRoute(1000, 'Operations', [{ gl_account: '5000', treatment: 'expense' }])
    expect(r.required_approver).toBe('auto')
  })

  it('routes $1K–$10K to dept_manager', () => {
    const r = getApprovalRoute(5000, 'Operations', [{ gl_account: '5070', treatment: 'expense' }])
    expect(r.required_approver).toBe('dept_manager')
  })

  it('routes >$10K to vp_finance', () => {
    const r = getApprovalRoute(15000, 'Operations', [{ gl_account: '5070', treatment: 'expense' }])
    expect(r.required_approver).toBe('vp_finance')
  })

  it('routes fixed asset (1500) to vp_finance regardless of amount', () => {
    const r = getApprovalRoute(500, 'Engineering', [{ gl_account: '1500', treatment: 'capitalize' }])
    expect(r.required_approver).toBe('vp_finance')
    expect(r.override_reason).toContain('Fixed Asset')
  })

  it('Marketing auto-approves up to $2.5K', () => {
    const r = getApprovalRoute(2500, 'Marketing', [{ gl_account: '5050', treatment: 'expense' }])
    expect(r.required_approver).toBe('auto')
    expect(r.override_reason).toContain('Marketing')
  })

  it('Marketing does NOT auto-approve above $2.5K', () => {
    const r = getApprovalRoute(2501, 'Marketing', [{ gl_account: '5050', treatment: 'expense' }])
    expect(r.required_approver).toBe('dept_manager')
  })

  it('Engineering auto-approves up to $5K if all lines are cloud/software', () => {
    const r = getApprovalRoute(5000, 'Engineering', [
      { gl_account: '5020', treatment: 'expense' },
      { gl_account: '5010', treatment: 'expense' },
    ])
    expect(r.required_approver).toBe('auto')
    expect(r.override_reason).toContain('Engineering')
  })

  it('Engineering does NOT auto-approve if any line is not cloud/software', () => {
    const r = getApprovalRoute(3000, 'Engineering', [
      { gl_account: '5020', treatment: 'expense' },
      { gl_account: '5000', treatment: 'expense' },
    ])
    expect(r.required_approver).toBe('dept_manager')
  })

  it('denies (fail closed) when department is unknown', () => {
    const r = getApprovalRoute(500, 'UnknownDept', [{ gl_account: '5000', treatment: 'expense' }])
    expect(r.required_approver).toBe('denied')
    expect(r.override_reason).toContain('UnknownDept')
  })
})
