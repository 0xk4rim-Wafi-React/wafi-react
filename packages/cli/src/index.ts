// wafi-ctl - CLI for Wafi-React
// Commands: plan, deploy, rollback, status, allowlist, keys.

import { Command } from 'commander'
import { config } from './config.js'
import { planCommand } from './commands/plan.js'
import { deployCommand } from './commands/deploy.js'
import { rollbackCommand } from './commands/rollback.js'
import { statusCommand } from './commands/status.js'
import { allowlistCommand } from './commands/allowlist.js'
import { keysCommand } from './commands/keys.js'
import { loginCommand } from './commands/login.js'
import { agentKeyCommand } from './commands/agent-key.js'

const program = new Command()

program
  .name('wafi-ctl')
  .description('Wafi-React control plane CLI')
  .version('0.0.0')
  .option('-c, --config <path>', 'Config file path')
  .option('-e, --env <environment>', 'Environment (lab, staging, prod)', 'lab')
  .option('--api-url <url>', 'API base URL', 'http://localhost:3000')
  .option('--token <token>', 'Bearer token')
  .hook('preAction', (thisCommand) => {
    const opts = thisCommand.opts()
    config.API_URL = opts.apiUrl
    config.TOKEN = opts.token
    config.ENV = opts.env
  })

program.addCommand(planCommand)
program.addCommand(deployCommand)
program.addCommand(rollbackCommand)
program.addCommand(statusCommand)
program.addCommand(allowlistCommand)
program.addCommand(keysCommand)
program.addCommand(loginCommand)
program.addCommand(agentKeyCommand)

program.parseAsync(process.argv).catch(err => {
  console.error('❌', err.message)
  process.exit(1)
})