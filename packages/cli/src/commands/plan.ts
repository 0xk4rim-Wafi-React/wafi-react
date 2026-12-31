// wafi-ctl - Plan command
// wafi-ctl plan --profile lab

import { Command } from 'commander'
import { config } from '../config.js'
import { apiRequest } from '../utils/api.js'

export const planCommand = new Command('plan')
  .description('Create and validate a deployment plan')
  .option('--profile <name>', 'Profile name (lab, staging, prod)', 'lab')
  .option('--policy-id <id>', 'Policy ID to plan')
  .option('--dry-run', 'Validate without creating revision')
  .action(async (options) => {
    console.log(`📋 Creating plan for profile: ${options.profile}`)

    if (options.policyId) {
      console.log(`📄 Policy: ${options.policyId}`)
    }

    if (options.dryRun) {
      console.log('🔍 Dry run mode - validation only')
    }

    try {
      // Fetch policy
      const policy = options.policyId
        ? await apiRequest('GET', `/api/v1/policies/${options.policyId}`)
        : await apiRequest('GET', '/api/v1/policies/current')
      console.log(`✅ Policy loaded: ${policy.name} (${policy.status})`)

      // Validate
      const validation = await apiRequest('POST', `/api/v1/policies/${policy.id}/validate`)
      console.log(`✅ Validation: ${validation.valid ? 'PASSED' : 'FAILED'}`)
      if (!validation.valid) {
        for (const error of validation.errors) {
          console.error(`  ❌ ${error}`)
        }
        process.exit(1)
      }

      if (!options.dryRun) {
        // Create revision
        const revision = await apiRequest('POST', `/api/v1/policies/${policy.id}/finalize`)
        console.log(`✅ Revision created: ${revision.revisionId}`)
        console.log(`📝 Manifest: ${revision.manifest.issuedAt} → ${revision.manifest.expiresAt}`)
      }

      console.log('✅ Plan ready for canary deployment')
    } catch (error: any) {
      console.error('❌ Plan failed:', error.message)
      process.exit(1)
    }
  })