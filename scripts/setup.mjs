#!/usr/bin/env node
// Wafi-React - one-command local setup
// Usage: pnpm bootstrap [--yes] [--db-url <url>] [--no-docker] [--no-install]
//        [--no-seed] [--reset-env] [--edge] [--help]

import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = name => args.includes(name)
const value = name => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}

if (flag('--help') || flag('-h')) {
  console.log(`Wafi-React setup

Options:
  --yes             non-interactive
  --db-url <url>    override DATABASE_URL
  --no-docker       never start Docker
  --no-install      skip pnpm install
  --no-build        skip the workspace build
  --no-seed         skip the demo seed
  --reset-env       regenerate packages/api/.env
  --edge            print the edge agent command
  --help            this message
`)
  process.exit(0)
}

const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
const envFile = resolve(root, 'packages/api/.env')
const envExample = resolve(root, 'packages/api/.env.example')
let stepNumber = 0
const steps = 8

function title(message) {
  stepNumber += 1
  console.log(`\n[${stepNumber}/${steps}] ${message}`)
}

function ok(message) {
  console.log(`  ok   ${message}`)
}

function warn(message) {
  console.log(`  warn ${message}`)
}

function fail(message) {
  console.error(`  fail ${message}`)
  process.exit(1)
}

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    ...options
  })
  if (result.error) fail(`${command}: ${result.error.message}`)
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function commandWorks(command, commandArgs = ['--version']) {
  const result = spawnSync(command, commandArgs, {
    cwd: root,
    stdio: 'ignore',
    shell: process.platform === 'win32',
    timeout: 5000
  })
  return result.status === 0
}

function dockerReady() {
  const result = spawnSync('docker', ['info'], {
    cwd: root,
    stdio: 'ignore',
    timeout: 5000,
    shell: process.platform === 'win32'
  })
  return result.status === 0
}

function composeCommand() {
  if (spawnSync('docker', ['compose', 'version'], { stdio: 'ignore', timeout: 5000, shell: process.platform === 'win32' }).status === 0) {
    return { command: 'docker', args: ['compose'] }
  }
  if (commandWorks('docker-compose')) {
    return { command: 'docker-compose', args: [] }
  }
  return null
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

function setEnvValue(content, key, newValue) {
  const pattern = new RegExp(`^${key}=.*$`, 'm')
  return pattern.test(content) ? content.replace(pattern, `${key}=${newValue}`) : `${content}\n${key}=${newValue}\n`
}

function checkPort(host, port, timeout = 1500) {
  return new Promise(resolvePort => {
    const socket = connect({ host, port })
    const done = result => {
      socket.destroy()
      resolvePort(result)
    }
    socket.setTimeout(timeout)
    socket.once('connect', () => done(true))
    socket.once('timeout', () => done(false))
    socket.once('error', () => done(false))
  })
}

async function waitForPort(host, port, timeout = 25000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await checkPort(host, port)) return true
    await new Promise(resolveDelay => setTimeout(resolveDelay, 500))
  }
  return false
}

function databaseTarget(databaseUrl) {
  const parsed = new URL(databaseUrl)
  return {
    host: parsed.hostname || 'localhost',
    port: Number(parsed.port || 5432)
  }
}

console.log('Wafi-React setup')
console.log('One command for dependencies, secrets, database, schema and seed.')

title('Node.js')
const nodeMajor = Number(process.versions.node.split('.')[0])
if (nodeMajor < 20) fail(`Node.js ${process.versions.node} is too old. Use Node 20 or newer.`)
ok(`Node.js ${process.versions.node}`)

title('pnpm')
if (!commandWorks(pnpm)) {
  fail(`pnpm is not available. Install it with: npm install -g pnpm@9`)
}
ok(`pnpm ${spawnSync(pnpm, ['--version'], { encoding: 'utf8', shell: process.platform === 'win32' }).stdout.trim()}`)

title('Workspace dependencies')
if (flag('--no-install')) {
  warn('skipped with --no-install')
} else {
  run(pnpm, ['install', '--frozen-lockfile'])
  ok('dependencies installed')
}

title('Workspace build')
if (flag('--no-build')) {
  warn('skipped with --no-build')
} else {
  run(pnpm, ['build'])
  ok('workspace built')
}

title('Local environment')
if (!existsSync(envExample)) fail('packages/api/.env.example is missing.')
if (existsSync(envFile) && !flag('--reset-env')) {
  ok('packages/api/.env already exists, left untouched')
} else {
  let content = readFileSync(envExample, 'utf8')
  const jwt = randomBytes(32).toString('hex')
  const privateKey = randomBytes(48).toString('base64')
  const publicKey = randomBytes(48).toString('base64')
  content = setEnvValue(content, 'JWT_SECRET', jwt)
  content = setEnvValue(content, 'SIGNING_PRIVATE_KEY', privateKey)
  content = setEnvValue(content, 'SIGNING_PUBLIC_KEY', publicKey)
  writeFileSync(envFile, content, { mode: 0o600 })
  chmodSync(envFile, 0o600)
  ok('packages/api/.env generated with random local secrets')
}

let content = readFileSync(envFile, 'utf8')
const parsedEnv = parseEnv(content)
const databaseUrl = value('--db-url') || process.env.DATABASE_URL || parsedEnv.DATABASE_URL || 'postgresql://wafi:wafi@localhost:5432/wafi'

if (value('--db-url')) {
  content = setEnvValue(content, 'DATABASE_URL', value('--db-url'))
  writeFileSync(envFile, content, { mode: 0o600 })
}

const { host, port } = databaseTarget(databaseUrl)
ok(`database target ${host}:${port}`)

title('PostgreSQL')
let reachable = await checkPort(host, port)
if (!reachable && !flag('--no-docker') && dockerReady()) {
  const compose = composeCommand()
  if (compose) {
    console.log('  starting the Docker PostgreSQL service...')
    const up = spawnSync(compose.command, [...compose.args, 'up', '-d', '--wait', 'db'], {
      cwd: root,
      stdio: 'inherit',
      shell: process.platform === 'win32'
    })
    if (up.status !== 0) {
      spawnSync(compose.command, [...compose.args, 'up', '-d', 'db'], {
        cwd: root,
        stdio: 'inherit',
        shell: process.platform === 'win32'
      })
    }
    reachable = await waitForPort(host, port)
  }
}

if (!reachable) {
  console.error(`
PostgreSQL is not reachable at ${host}:${port}.

Start it with one of these options, then rerun pnpm bootstrap:

  Docker:
    docker compose up -d --wait db

  Local PostgreSQL:
    sudo -u postgres psql -c "CREATE ROLE wafi LOGIN PASSWORD 'wafi';"
    sudo -u postgres createdb -O wafi wafi

Or pass a different URL:
    pnpm bootstrap --db-url postgresql://user:pass@host:5432/database
`)
  process.exit(1)
}
ok('PostgreSQL reachable')

title('Schema')
run(pnpm, ['db:push'])
ok('schema applied')

title('Demo data')
if (flag('--no-seed')) {
  warn('skipped with --no-seed')
} else {
  run(pnpm, ['db:seed'])
  ok('demo tenant and users seeded')
}

console.log(`
Ready.

  Console  http://localhost:5173
  API      http://localhost:3000
  Login    admin@demo.local / admin123

Start everything with:

  pnpm start

Diagnose with:

  pnpm diagnose
`)

if (flag('--edge')) {
  console.log(`
Edge agent, optional:

  TENANT_ID=00000000-0000-0000-0000-000000000001 \\
  API_KEY=wafi_live_00000000-0000-0000-0000-000000000001 \\
  pnpm dev:edge
`)
}
