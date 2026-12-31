#!/usr/bin/env node
// Wafi-React - environment doctor
// Usage: pnpm diagnose [--json]

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { connect } from 'node:net'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const json = process.argv.includes('--json')
const results = []
let fatal = false

function record(level, name, detail) {
  results.push({ level, name, detail })
  if (level === 'fail') fatal = true
}

function parseEnv(content) {
  const result = {}
  for (const line of content.split(/\r?\n/)) {
    if (!line || line.trimStart().startsWith('#')) continue
    const index = line.indexOf('=')
    if (index < 0) continue
    result[line.slice(0, index).trim()] = line.slice(index + 1).trim()
  }
  return result
}

function portOpen(port, host = '127.0.0.1') {
  return new Promise(resolvePort => {
    const socket = connect({ host, port })
    const done = value => {
      socket.destroy()
      resolvePort(value)
    }
    socket.setTimeout(800)
    socket.once('connect', () => done(true))
    socket.once('timeout', () => done(false))
    socket.once('error', () => done(false))
  })
}

async function health(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1200) })
    return response.status
  } catch {
    return null
  }
}

function pnpmVersion() {
  const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
  const result = spawnSync(command, ['--version'], {
    encoding: 'utf8',
    timeout: 5000,
    shell: process.platform === 'win32'
  })
  return result.status === 0 ? result.stdout.trim() : null
}

async function main() {
  const nodeMajor = Number(process.versions.node.split('.')[0])
  if (nodeMajor >= 20) record('ok', 'Node.js', process.versions.node)
  else record('fail', 'Node.js', `${process.versions.node} is older than 20`)

  const pnpm = pnpmVersion()
  if (pnpm) record('ok', 'pnpm', pnpm)
  else record('fail', 'pnpm', 'not found, install pnpm 9 with npm install -g pnpm@9')

  const envPath = resolve(root, 'packages/api/.env')
  let env = {}
  if (!existsSync(envPath)) {
    record('fail', 'Environment', 'packages/api/.env is missing, run pnpm bootstrap')
  } else {
    env = parseEnv(readFileSync(envPath, 'utf8'))
    record('ok', 'Environment', 'packages/api/.env found')
    record(env.JWT_SECRET?.length >= 32 ? 'ok' : 'fail', 'JWT secret', `${env.JWT_SECRET?.length ?? 0} chars, minimum 32`)
    record(env.SIGNING_PRIVATE_KEY?.length >= 64 ? 'ok' : 'fail', 'Signing key', `${env.SIGNING_PRIVATE_KEY?.length ?? 0} chars, minimum 64`)
  }

  const docker = spawnSync('docker', ['info'], {
    stdio: 'ignore',
    timeout: 4000,
    shell: process.platform === 'win32'
  })
  if (docker.status === 0) {
    record('ok', 'Docker daemon', 'available')
    const compose = spawnSync('docker', ['compose', 'version'], { stdio: 'ignore', timeout: 4000, shell: process.platform === 'win32' })
    record(compose.status === 0 ? 'ok' : 'warn', 'Docker Compose', compose.status === 0 ? 'available' : 'not available')
  } else {
    record('warn', 'Docker daemon', 'unavailable, local PostgreSQL or Docker Desktop required')
  }

  if (env.DATABASE_URL) {
    try {
      const target = new URL(env.DATABASE_URL)
      const host = target.hostname || 'localhost'
      const port = Number(target.port || 5432)
      const reachable = await portOpen(port, host)
      record(reachable ? 'ok' : 'fail', 'PostgreSQL', reachable ? `${host}:${port} reachable` : `${host}:${port} unreachable, run pnpm bootstrap`)
    } catch {
      record('fail', 'PostgreSQL', 'DATABASE_URL is not a valid URL')
    }
  }

  const apiOpen = await portOpen(3000)
  if (apiOpen) {
    const status = await health('http://127.0.0.1:3000/healthz')
    record(status === 200 ? 'ok' : 'warn', 'API', status === 200 ? 'health 200' : 'port open, health not ready')
  } else {
    record('info', 'API', 'not running, start with pnpm start')
  }

  const consoleOpen = await portOpen(5173)
  if (consoleOpen) {
    const status = await health('http://127.0.0.1:5173/')
    record(status === 200 ? 'ok' : 'warn', 'Console', status === 200 ? 'http 200' : 'port open, http not ready')
  } else {
    record('info', 'Console', 'not running, start with pnpm start')
  }

  const edgeOpen = await portOpen(9090)
  record(edgeOpen ? 'ok' : 'info', 'Edge', edgeOpen ? 'health port open' : 'not running, optional')

  if (json) {
    console.log(JSON.stringify({ fatal, results }, null, 2))
  } else {
    for (const result of results) {
      const label = result.level === 'ok' ? 'ok  ' : result.level === 'warn' ? 'warn' : result.level === 'fail' ? 'fail' : 'info'
      console.log(`[${label}] ${result.name}: ${result.detail}`)
    }
    console.log('')
    if (fatal) console.log('Fix the failures above, then run pnpm diagnose again.')
    else console.log('Environment looks ready. Start with pnpm start.')
  }

  process.exit(fatal ? 1 : 0)
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
