// wafi-ctl - Allowlist command
// wafi-ctl allowlist --sync-from git --path allowlist.yaml

import { Command } from 'commander'
import { config } from '../config.js'
import { apiRequest } from '../utils/api.js'
import * as fs from 'fs'
import * as yaml from 'yaml'

export const allowlistCommand = new Command('allowlist')
  .description('Manage survival allowlist')
  .option('--list', 'List all allowlist entries')
  .option('--sync-from git', 'Sync from Git repository')
  .option('--path <path>', 'Path to allowlist file (for git sync)', 'allowlist.yaml')
  .option('--add <entry>', 'Add entry (format: type:value:reason)')
  .option('--remove <id>', 'Remove entry by ID')
  .action(async (options) => {
    try {
      if (options.list) {
        const entries = await apiRequest('GET', '/api/v1/allowlist')
        console.log('📋 Allowlist entries:')
        for (const entry of entries) {
          const expired = entry.expiresAt && new Date(entry.expiresAt) < new Date()
          console.log(`  ${entry.id}: ${entry.type}:${entry.value} - ${entry.reason} ${expired ? '(EXPIRED)' : ''}`)
        }
        return
      }

      if (options.syncFrom === 'git') {
        console.log(`📥 Syncing from Git: ${options.path}`)
        // In production, this would fetch from Git
        // For now, read local file
        if (!fs.existsSync(options.path)) {
          console.error(`❌ File not found: ${options.path}`)
          process.exit(1)
        }

        const content = fs.readFileSync(options.path, 'utf-8')
        const parsed = yaml.parse(content)

        if (!parsed.entries || !Array.isArray(parsed.entries)) {
          console.error('❌ Invalid allowlist format: expected { entries: [] }')
          process.exit(1)
        }

        const result = await apiRequest('POST', '/api/v1/allowlist/sync', { entries: parsed.entries })
        console.log(`✅ Synced ${result.applied} entries`)
        return
      }

      if (options.add) {
        const [type, value, reason] = options.add.split(':')
        if (!type || !value || !reason) {
          console.error('❌ Format: type:value:reason')
          process.exit(1)
        }
        const entry = await apiRequest('POST', '/api/v1/allowlist', { type, value, reason, source: 'api' })
        console.log(`✅ Added: ${entry.id}`)
        return
      }

      if (options.remove) {
        await apiRequest('DELETE', `/api/v1/allowlist/${options.remove}`)
        console.log(`✅ Removed: ${options.remove}`)
        return
      }

      console.log('Usage: wafi-ctl allowlist --list | --sync-from git | --add type:value:reason | --remove <id>')
    } catch (error: any) {
      console.error('❌ Allowlist failed:', error.message)
      process.exit(1)
    }
  })