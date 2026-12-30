// wafi-react-edge - Edge agent entry point
// RPZ sync, metrics push, allowlist sync, health endpoints.

import { config } from './config'
import { startRPZSync } from './rpz'
import { startMetricsPush } from './metrics'
import { startAllowlistSync } from './allowlist'
import { startHealthServer } from './health'

async function main() {
  console.log('🚀 Starting Wafi-React Edge Agent')
  console.log(`   Tenant: ${config.TENANT_ID}`)
  console.log(`   API: ${config.API_URL}`)
  console.log(`   Mode: ${config.MODE}`)

  // Validate config
  if (!config.TENANT_ID || !config.API_KEY) {
    console.error('❌ Missing required config: TENANT_ID, API_KEY')
    process.exit(1)
  }

  // Start services
  await Promise.all([
    startRPZSync(),
    startMetricsPush(),
    startAllowlistSync(),
    startHealthServer()
  ])

  console.log('✅ Edge agent running')

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('🛑 Shutting down...')
    process.exit(0)
  })
}

main().catch(err => {
  console.error('❌ Fatal error:', err)
  process.exit(1)
})