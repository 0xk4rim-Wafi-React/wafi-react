// wafi-ctl - Status command
// wafi-ctl status --policy <id> --revision <id>

import { Command } from 'commander'
import { config } from '../config.js'
import { apiRequest } from '../utils/api.js'

export const statusCommand = new Command('status')
  .description('Show policy, revision, or system status')
  .option('--policy <id>', 'Policy ID')
  .option('--revision <id>', 'Revision ID')
  .option('--live', 'Live cockpit view (TTL countdown, metrics)')
  .action(async (options) => {
    try {
      if (options.revision) {
        const rev = await apiRequest('GET', `/api/v1/revisions/${options.revision}`)
        console.log(`📋 Revision: ${rev.id}`)
        console.log(`   Status: ${rev.status}`)
        console.log(`   Policy: ${rev.policyId}`)
        console.log(`   Deployed: ${rev.deployedAt || 'N/A'}`)
        console.log(`   Rolled back: ${rev.rolledBackAt || 'N/A'}`)
        console.log(`   Rules hash: ${rev.rulesHash}`)
        console.log(`   Scopes hash: ${rev.scopesHash}`)
        console.log(`   Allowlist hash: ${rev.allowlistHash}`)
        return
      }

      if (options.policy) {
        const policy = await apiRequest('GET', `/api/v1/policies/${options.policy}`)
        console.log(`📋 Policy: ${policy.name} (${policy.id})`)
        console.log(`   Status: ${policy.status}`)
        console.log(`   TTL: ${policy.ttlSec}s`)
        console.log(`   Current revision: ${policy.currentRevisionId || 'none'}`)
        console.log(`   Scopes: ${policy.scopes?.length || 0}`)
        console.log(`   Rules: ${policy.rules?.length || 0}`)
        console.log(`   Allowlist: ${policy.allowlist?.length || 0}`)
        return
      }

      if (options.live) {
        console.log('🎮 Live cockpit - connecting to SSE...')
        // In production, connect to /api/v1/metrics/stream
        console.log('   (SSE connection would show real-time sparklines here)')
        return
      }

      // Default: system status
      const health = await apiRequest('GET', '/healthz')
      console.log(`🏥 System: ${health.status}`)
      console.log(`⏰ Time: ${health.timestamp}`)
    } catch (error: any) {
      console.error('❌ Status failed:', error.message)
      process.exit(1)
    }
  })