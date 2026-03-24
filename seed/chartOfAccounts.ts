import { db } from '@/db'
import { glAccounts } from '@/db/schema'

export async function seedChartOfAccounts() {
  await db.insert(glAccounts).values([
    { gl_code: '1300', account_name: 'Prepaid Expenses (General)', category: 'prepaid' },
    { gl_code: '1310', account_name: 'Prepaid Software', category: 'prepaid' },
    { gl_code: '1320', account_name: 'Prepaid Insurance', category: 'prepaid' },
    { gl_code: '1500', account_name: 'Fixed Assets', category: 'asset' },
    { gl_code: '2100', account_name: 'Accrued Expenses (General)', category: 'accrual' },
    { gl_code: '2110', account_name: 'Accrued Professional Services', category: 'accrual' },
    { gl_code: '5000', account_name: 'Office Supplies', category: 'expense' },
    { gl_code: '5010', account_name: 'Software & Subscriptions', category: 'expense' },
    { gl_code: '5020', account_name: 'Cloud Hosting & Infrastructure', category: 'expense' },
    { gl_code: '5030', account_name: 'Professional Services — Legal', category: 'expense' },
    { gl_code: '5040', account_name: 'Professional Services — Consulting', category: 'expense' },
    { gl_code: '5050', account_name: 'Marketing & Advertising', category: 'expense' },
    { gl_code: '5060', account_name: 'Travel & Entertainment', category: 'expense' },
    { gl_code: '5070', account_name: 'Facilities & Maintenance', category: 'expense' },
    { gl_code: '5080', account_name: 'Training & Development', category: 'expense' },
    { gl_code: '5090', account_name: 'Telecom & Internet', category: 'expense' },
    { gl_code: '5100', account_name: 'Insurance Expense', category: 'expense' },
    { gl_code: '5110', account_name: 'Equipment (under $5,000)', category: 'expense' },
  ]).onConflictDoNothing()
}
