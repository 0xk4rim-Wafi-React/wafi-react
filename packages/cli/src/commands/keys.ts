// wafi-ctl - Keys command
// wafi-ctl keys --rotate --kid wafi-2

import { Command } from 'commander'
import { config } from '../config.js'
import { apiRequest } from '../utils/api.js'

export const keysCommand = new Command('keys')
  .description('Manage JWS signing keys')
  .option('--list', 'List all signing keys')
  .option('--rotate', 'Rotate to new key')
  .option('--kid <id>', 'Key ID for new key', 'wafi-2')
  .option('--jwks', 'Show JWKS')
  .action(async (options) => {
    try {
      if (options.list) {
        const keys = await apiRequest('GET', '/api/v1/admin/keys')
        console.log('🔐 Signing keys:')
        for (const key of keys) {
          console.log(`  ${key.kid}: ${key.isActive ? '🟢 ACTIVE' : '🔴 INACTIVE'} (created: ${key.createdAt}${key.revokedAt ? ', revoked: ' + key.revokedAt : ''})`)
        }
        return
      }

      if (options.jwks) {
        const jwks = await apiRequest('GET', '/.well-known/jwks.json')
        console.log(JSON.stringify(jwks, null, 2))
        return
      }

      if (options.rotate) {
        console.log(`🔄 Rotating key to: ${options.kid}`)
        const result = await apiRequest('POST', '/api/v1/admin/keys/rotate', { kid: options.kid })
        console.log(`✅ Key rotated: ${result.kid}`)
        console.log(`⏳ Grace period: 24h for old signatures`)
        return
      }

      console.log('Usage: wafi-ctl keys --list | --jwks | --rotate --kid <id>')
    } catch (error: any) {
      console.error('❌ Keys failed:', error.message)
      process.exit(1)
    }
  })