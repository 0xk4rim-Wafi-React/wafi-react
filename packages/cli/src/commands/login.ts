// wafi-ctl - Login command
// wafi-ctl login --email admin@demo.local --password admin123

import { Command } from 'commander'
import { apiRequest } from '../utils/api.js'

export const loginCommand = new Command('login')
  .description('Authenticate and print a JWT')
  .option('--email <email>', 'Account email', 'admin@demo.local')
  .option('--password <password>', 'Account password', 'admin123')
  .action(async (options) => {
    try {
      const result = await apiRequest('POST', '/api/v1/auth/login', {
        email: options.email,
        password: options.password
      })
      console.log(result.token)
    } catch (error: any) {
      console.error('❌ Login failed:', error.message)
      process.exit(1)
    }
  })
