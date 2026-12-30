// wafi-ctl - Deploy command
// wafi-ctl deploy --revision wafi-rev-2026-12-30-001 --canary|--global

import { Command } from 'commander'
import { config } from '../config.js'
import { apiRequest } from '../utils/api.js'

export const deployCommand = new Command('deploy')
  .description('Deploy a revision to canary or promote to global')
  .requiredOption('--revision <id>', 'Revision ID to deploy')
  .option('--canary', 'Deploy to canary zone')
  .option('--global', 'Promote canary to global')
  .action(async (options) => {
    if (!options.canary && !options.global) {
      console.error('❌ Must specify --canary or --global')
      process.exit(1)
    }

    console.log(`🚀 Deploying revision: ${options.revision}`)

    try {
      if (options.canary) {
        console.log('🐤 Deploying to CANARY...')
        const result = await apiRequest('POST', `/api/v1/policies/current/deploy-canary`, { revisionId: options.revision })
        console.log(`✅ Canary deployed: ${result.revisionId}`)
        console.log('📊 Monitor metrics at: /api/v1/metrics/stream?revision_id=' + result.revisionId)
      }

      if (options.global) {
        console.log('🌍 Promoting to GLOBAL...')
        const result = await apiRequest('POST', `/api/v1/policies/current/promote-global`, { revisionId: options.revision })
        console.log(`✅ Global promotion: ${result.revisionId}`)
        console.log('⏰ TTL started - automatic rollback on expiry')
      }

      console.log('✅ Deployment complete')
    } catch (error: any) {
      console.error('❌ Deployment failed:', error.message)
      process.exit(1)
    }
  })