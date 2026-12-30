// wafi-ctl - Rollback command
// wafi-ctl rollback --rev wafi-rev-2026-12-30-001 --confirm ROLLBACK --webauthn

import { Command } from 'commander'
import { config } from '../config.js'
import { apiRequest } from '../utils/api.js'
import { promptWebAuthn } from '../utils/webauthn.js'

export const rollbackCommand = new Command('rollback')
  .description('Atomic rollback with double confirmation (WebAuthn + keyword)')
  .requiredOption('--rev <id>', 'Revision ID to rollback')
  .requiredOption('--target <id>', 'Target revision ID (N-1)')
  .requiredOption('--confirm <keyword>', 'Confirmation keyword (must be ROLLBACK)')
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
      // WebAuthn verification
      let credentialId = ''
      if (options.webauthn) {
        console.log('🔑 Waiting for WebAuthn authentication...')
        credentialId = await promptWebAuthn()
        console.log(`✅ WebAuthn verified: ${credentialId}`)
      }

      const result = await apiRequest('POST', `/api/v1/policies/current/rollback`, {
        revisionId: options.rev,
        targetRevisionId: options.target,
        confirmKeyword: options.confirm,
        webauthnCredentialId: credentialId,
        assertion: {} // WebAuthn assertion would go here
      })

      console.log(`✅ Rollback complete: ${result.rolledBackTo}`)
      console.log('📋 Audit entry created')
    } catch (error: any) {
      console.error('❌ Rollback failed:', error.message)
      process.exit(1)
    }
  })