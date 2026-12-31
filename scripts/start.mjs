#!/usr/bin/env node
// Wafi-React - start API and console together
// Usage: pnpm start [--edge] [--api-only] [--console-only] [--no-open] [--force]

import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { connect } from 'node:net'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = name => args.includes(name)
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
const children = []
let shuttingDown = false

function portOpen(port) {
  return new Promise(resolvePort => {
    const socket = connect({ host: '127.0.0.1', port })
    const done = result => {
      socket.destroy()
      resolvePort(result)
    }
    socket.setTimeout(800)
    socket.once('connect', () => done(true))
    socket.once('timeout', () => done(false))
    socket.once('error', () => done(false))
  })
}

function openBrowser(url) {
  if (flag('--no-open')) return
  const command = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open'
  const commandArgs = process.platform === 'win32' ? ['/c', 'start', '', url] : [url]
  spawnSync(command, commandArgs, { stdio: 'ignore' })
}

function launch(name, commandArgs, env = {}) {
  const child = spawn(pnpm, commandArgs, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...env },
    detached: process.platform !== 'win32'
  })
  children.push({ name, child })
  child.on('error', error => {
    if (shuttingDown) return
    console.error(`[${name}] ${error.message}`)
    shutdown(1)
  })
  child.on('exit', code => {
    if (shuttingDown) return
    console.error(`\n[${name}] exited with code ${code ?? 1}`)
    shutdown(code ?? 1)
  })
  return child
}

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  console.log('\nStopping Wafi-React services...')
  for (const { child } of children) {
    if (!child.pid) continue
    try {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
      } else {
        process.kill(-child.pid, 'SIGTERM')
      }
    } catch {
      // Already stopped.
    }
  }
  setTimeout(() => process.exit(code), 400)
}

async function waitFor(url, timeout = 30000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) })
      if (response.ok) return true
    } catch {
      // Retry.
    }
    await new Promise(resolveDelay => setTimeout(resolveDelay, 500))
  }
  return false
}

async function main() {
  if (flag('--help') || flag('-h')) {
    console.log(`Wafi-React start

Options:
  --edge           also start the edge agent
  --api-only       API only
  --console-only   console only
  --no-open        do not open the browser
  --force          ignore ports already in use
`)
    process.exit(0)
  }

  if (!existsSync(resolve(root, 'packages/api/.env'))) {
    console.error('packages/api/.env is missing. Run pnpm bootstrap first.')
    process.exit(1)
  }

  const apiOnly = flag('--api-only')
  const consoleOnly = flag('--console-only')

  if (!flag('--force')) {
    if (!consoleOnly && await portOpen(3000)) {
      console.error('Port 3000 is already in use. Run pnpm diagnose, then stop the process or use --force.')
      process.exit(1)
    }
    if (!apiOnly && await portOpen(5173)) {
      console.error('Port 5173 is already in use. Run pnpm diagnose, then stop the process or use --force.')
      process.exit(1)
    }
  }

  console.log('Wafi-React dev stack')
  if (!consoleOnly) console.log('  API      http://localhost:3000')
  if (!apiOnly) console.log('  Console  http://localhost:5173')
  console.log('  Stop     Ctrl+C')

  if (!consoleOnly) launch('api', ['--filter=wafi-react-api', 'dev'])
  if (!apiOnly) launch('console', ['--filter=wafi-console', 'dev'])

  if (flag('--edge') && !apiOnly && !consoleOnly) {
    launch('edge', ['--filter=wafi-react-edge', 'dev'], {
      TENANT_ID: '00000000-0000-0000-0000-000000000001',
      API_KEY: 'wafi_live_00000000-0000-0000-0000-000000000001',
      API_URL: 'http://localhost:3000'
    })
  }

  const checks = []
  if (!consoleOnly) checks.push(waitFor('http://127.0.0.1:3000/healthz').then(up => ({ name: 'API', up })))
  if (!apiOnly) checks.push(waitFor('http://127.0.0.1:5173/').then(up => ({ name: 'Console', up })))

  const results = await Promise.all(checks)
  for (const result of results) {
    if (result.up) console.log(`  ${result.name} is ready`)
    else console.warn(`  ${result.name} did not answer in time, check the logs above`)
  }

  if (!apiOnly) openBrowser('http://localhost:5173')
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

main().catch(error => {
  console.error(error)
  shutdown(1)
})

