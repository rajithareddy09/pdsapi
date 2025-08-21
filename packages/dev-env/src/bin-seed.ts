#!/usr/bin/env node

import './env'
import { ProductionSeeder, defaultProductionSeedConfig } from './seed/production-seed'

const run = async () => {
  console.log(`
██████╗
██╔═══██╗
██║██╗██║
██║██║██║
╚█║████╔╝
 ╚╝╚═══╝  Production Seeder

[ created by Bluesky ]`)

  const pdsUrl = process.env.SEED_PDS_URL || 'http://localhost:2583'
  const bskyUrl = process.env.SEED_BSKY_URL || 'http://localhost:2584'
  const ozoneUrl = process.env.SEED_OZONE_URL || 'http://localhost:2587'
  const plcUrl = process.env.SEED_PLC_URL || 'http://localhost:2582'
  const dbUrl = process.env.SEED_DB_POSTGRES_URL || 'postgresql://atproto:atproto_password@localhost:5432/atproto'

  console.log('🔧 Configuration:')
  console.log(`   PDS URL: ${pdsUrl}`)
  console.log(`   Bsky URL: ${bskyUrl}`)
  console.log(`   Ozone URL: ${ozoneUrl}`)
  console.log(`   PLC URL: ${plcUrl}`)
  console.log(`   Database URL: ${dbUrl}`)

  try {
    const seeder = await ProductionSeeder.create({
      pdsUrl,
      bskyUrl,
      ozoneUrl,
      plcUrl,
      dbUrl,
    })

    // Use custom config if provided, otherwise use defaults
    const config = {
      ...defaultProductionSeedConfig,
      adminEmail: process.env.SEED_ADMIN_EMAIL || defaultProductionSeedConfig.adminEmail,
      adminPassword: process.env.SEED_ADMIN_PASSWORD || defaultProductionSeedConfig.adminPassword,
      adminHandle: process.env.SEED_ADMIN_HANDLE || defaultProductionSeedConfig.adminHandle,
      inviteCode: process.env.SEED_INVITE_CODE,
    }

    await seeder.seed(config)
    await seeder.close()

    console.log('\n🎉 Seeding completed successfully!')
    console.log('\n📋 Created accounts:')
    console.log(`   Admin: ${config.adminHandle} (${config.adminEmail})`)
    console.log(`   Password: ${config.adminPassword}`)
    
    if (config.sampleUsers) {
      console.log('\n👥 Sample users:')
      config.sampleUsers.forEach(user => {
        console.log(`   ${user.handle} (${user.email}) - ${user.password}`)
      })
    }

    console.log('\n🔗 Service URLs:')
    console.log(`   PDS: ${pdsUrl}`)
    console.log(`   Bsky App View: ${bskyUrl}`)
    console.log(`   Ozone: ${ozoneUrl}`)
    console.log(`   PLC: ${plcUrl}`)

  } catch (error) {
    console.error('\n❌ Error during seeding:', error)
    process.exit(1)
  }
}

run()
