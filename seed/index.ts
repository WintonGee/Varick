import { seedChartOfAccounts } from './chartOfAccounts'
import { seedVendors } from './vendors'
import { seedPurchaseOrders } from './purchaseOrders'
import { seedInvoices } from './invoices'

export async function runSeed() {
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
