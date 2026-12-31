// wafi-ctl - Rollback command
// wafi-ctl rollback --rev wafi-rev-2026-12-30-001 --confirm ROLLBACK --webauthn

import { Command } from 'commander'
import { config } from '../config.js'
import { apiRequest } from '../utils/api.js'

export const rollbackCommand = new Command('rollback')
  .description('Atomic rollback with double confirmation (WebAuthn + keyword)')
  .requiredOption('--rev <id>', 'Revision ID to rollback')
  .requiredOption('--target <id>', 'Target revision ID (N-1)')
  .option('--policy <id>', 'Policy ID (defaults to the current policy)')
  .requiredOption('--confirm <keyword>', 'Confirmation keyword (must be ROLLBACK)')
  .option('--credential <id>', 'WebAuthn credential ID')
  .option('--webauthn-token <token>', 'Short-lived WebAuthn token from the console')
  .option('--webauthn', 'Use WebAuthn for approval', true)
  .action(async (options) => {
    if (options.confirm !== 'ROLLBACK') {
      console.error('❌ Confirmation keyword must be ROLLBACK')
      process.exit(1)
    }

    console.log(`🔄 Rolling back revision: ${options.rev}`)
    console.log(`🎯 Target revision: ${options.target}`)
    console.log(`🔐 Confirmation: ${options.confirm}`)

    try {
      const credentialId = options.credential
      const webauthnToken = options.webauthnToken || process.env.WAFI_WEBAUTHN_TOKEN
      if (!credentialId || !webauthnToken) {
        console.error('❌ WebAuthn is required. Run the assertion from the console, then pass --credential and --webauthn-token.')
        process.exit(1)
      }

      const policy = options.policy
        ? { id: options.policy }
        : await apiRequest('GET', '/api/v1/policies/current')

      const result = await apiRequest('POST', `/api/v1/policies/${policy.id}/rollback`, {
        revisionId: options.rev,
        targetRevisionId: options.target,
        confirmKeyword: options.confirm,
        webauthnCredentialId: credentialId,
        webauthnToken
      })

      console.log(`✅ Rollback complete: ${result.rolledBackTo}`)
      console.log('📋 Audit entry created')
    } catch (error: any) {
      console.error('❌ Rollback failed:', error.message)
      process.exit(1)
    }
  })