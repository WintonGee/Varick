import { db } from '@/db'
import { vendors } from '@/db/schema'

export async function seedVendors() {
  await db.insert(vendors).values([
    { vendor_id: 'vendor-cloudware', name: 'Cloudware Solutions' },
    { vendor_id: 'vendor-morrison', name: 'Morrison & Burke LLP' },
    { vendor_id: 'vendor-techdirect', name: 'TechDirect Inc.' },
    { vendor_id: 'vendor-apex', name: 'Apex Strategy Group' },
    { vendor_id: 'vendor-brightspark', name: 'BrightSpark Agency' },
    { vendor_id: 'vendor-quickprint', name: 'QuickPrint Co.' },
    { vendor_id: 'vendor-datasync', name: 'DataSync Pro' },
    { vendor_id: 'vendor-wework', name: 'WeWork' },
    { vendor_id: 'vendor-talentbridge', name: 'TalentBridge Partners' },
    { vendor_id: 'vendor-globaltech', name: 'Global Tech Summit' },
    { vendor_id: 'vendor-renewtech', name: 'RenewTech' },
    { vendor_id: 'vendor-cloudflare', name: 'Cloudflare' },
    { vendor_id: 'vendor-sarahchen', name: 'Sarah Chen Design LLC' },
    { vendor_id: 'vendor-modernspace', name: 'ModernSpace Builders' },
    { vendor_id: 'vendor-twilio', name: 'Twilio Inc.' },
    { vendor_id: 'vendor-freshbites', name: 'Fresh Bites Catering' },
  ]).onConflictDoNothing()
}
