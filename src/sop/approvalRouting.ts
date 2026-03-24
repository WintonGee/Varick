type LineClassification = {
  gl_account: string
  treatment: string
}

// 'denied' is the fail-closed result when no rule matches (spec: "No matching rule → deny")
type ApprovalRoute = {
  required_approver: 'auto' | 'dept_manager' | 'vp_finance' | 'denied'
  override_reason: string | null
}

const CLOUD_SOFTWARE_ACCOUNTS = new Set(['5010', '5020'])
const KNOWN_DEPARTMENTS = new Set(['Engineering', 'Marketing', 'Legal', 'Operations', 'Finance', 'HR'])

export function getApprovalRoute(
  totalAmount: number,
  department: string,
  lines: LineClassification[]
): ApprovalRoute {
  // Fixed asset override — always VP Finance regardless of amount or department
  const hasFixedAsset = lines.some(l => l.gl_account === '1500')
  if (hasFixedAsset) {
    return {
      required_approver: 'vp_finance',
      override_reason: 'Fixed Asset (1500) present — VP Finance required',
    }
  }

  // Marketing department override
  if (department === 'Marketing' && totalAmount <= 2500) {
    return {
      required_approver: 'auto',
      override_reason: 'Marketing dept override — auto-approve up to $2.5K',
    }
  }

  // Engineering department override
  const allCloudOrSoftware = lines.every(l => CLOUD_SOFTWARE_ACCOUNTS.has(l.gl_account))
  if (department === 'Engineering' && totalAmount <= 5000 && allCloudOrSoftware) {
    return {
      required_approver: 'auto',
      override_reason: 'Engineering dept override — all lines cloud/software, auto-approve up to $5K',
    }
  }

  // Base rules — apply to all known departments
  if (KNOWN_DEPARTMENTS.has(department)) {
    if (totalAmount <= 1000) return { required_approver: 'auto', override_reason: null }
    if (totalAmount <= 10000) return { required_approver: 'dept_manager', override_reason: null }
    return { required_approver: 'vp_finance', override_reason: null }
  }

  // Fail closed — unknown department with no matching rule
  return {
    required_approver: 'denied',
    override_reason: `No approval rule for department: ${department}`,
  }
}
