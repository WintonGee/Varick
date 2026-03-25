import { db } from '@/db'
import { seedChartOfAccounts } from './chartOfAccounts'
import { seedVendors } from './vendors'
import { seedPurchaseOrders } from './purchaseOrders'
import { seedInvoices } from './invoices'
import {
  journalEntryLines, journalEntries, amortizationEntries, amortizationSchedules,
  accrualRecords, approvalRecords, flags, evalResults, corrections,
  shadowProposals, invoiceLineItems, invoices, purchaseOrders, vendors, glAccounts
} from '@/db/schema'

async function clearAll() {
  // Delete in FK-safe order (children first)
  await db.delete(journalEntryLines)
  await db.delete(journalEntries)
  await db.delete(amortizationEntries)
  await db.delete(amortizationSchedules)
  await db.delete(accrualRecords)
  await db.delete(approvalRecords)
  await db.delete(flags)
  await db.delete(evalResults)
  await db.delete(corrections)
  await db.delete(shadowProposals)
  await db.delete(invoiceLineItems)
  await db.delete(invoices)
  await db.delete(purchaseOrders)
  await db.delete(vendors)
  await db.delete(glAccounts)
}

export async function runSeed() {
  console.log('Clearing all tables...')
  await clearAll()
  console.log('Seeding chart of accounts...')
  await seedChartOfAccounts()
  console.log('Seeding vendors...')
  await seedVendors()
  console.log('Seeding purchase orders...')
  await seedPurchaseOrders()
  console.log('Seeding invoices...')
  await seedInvoices()
  console.log('Seed complete.')
}

// Run directly if called as a script
if (require.main === module) {
  runSeed().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
