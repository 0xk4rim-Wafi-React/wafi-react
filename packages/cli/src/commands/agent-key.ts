// wafi-ctl - Agent API key command
// wafi-ctl agent-key --name edge-lab --token <admin JWT>

import { Command } from 'commander'
import { apiRequest } from '../utils/api.js'

export const agentKeyCommand = new Command('agent-key')
  .description('Create an agent API key and print it once')
  .requiredOption('--name <name>', 'Key name')
  .action(async (options) => {
    try {
      const result = await apiRequest('POST', '/api/v1/admin/api-keys', { name: options.name })
      console.log(`id: ${result.apiKey.id}`)
      console.log(`prefix: ${result.apiKey.prefix}`)
      console.log(`key: ${result.key}`)
      console.error('This key is shown once. Store it securely.')
    } catch (error: any) {
      console.error('❌ Agent key failed:', error.message)
      process.exit(1)
    }
  })
