// wafi-react-edge - Health endpoint
// HTTP :9090/healthz for liveness/readiness probes.

import { createServer } from 'http'
import { config } from './config'
import { getCurrentZones } from './rpz'
import { getAllowlistCache, getLastSync } from './allowlist'

let startTime = Date.now()

export async function startHealthServer(): Promise<void> {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url || '', `http://localhost${config.HEALTH_LISTEN}`)

    if (url.pathname === '/healthz') {
      await handleHealth(req, res)
    } else if (url.pathname === '/ready') {
      await handleReady(req, res)
    } else if (url.pathname === '/metrics') {
      await handleMetrics(req, res)
    } else {
      res.writeHead(404)
      res.end('Not Found')
    }
  })

  const [host, port] = config.HEALTH_LISTEN.split(':')
  server.listen(parseInt(port || '9090'), host || '0.0.0.0', () => {
    console.log(`🏥 Health server listening on ${config.HEALTH_LISTEN}`)
  })
}

async function handleHealth(req: any, res: any): Promise<void> {
  res.writeHead(200, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({
    status: 'ok',
    uptimeMs: Date.now() - startTime,
    timestamp: new Date().toISOString(),
    version: '0.0.0'
  }))
}

async function handleReady(req: any, res: any): Promise<void> {
  // Check critical dependencies
  const checks = {
    rpz: getCurrentZones().length > 0,
    allowlist: getAllowlistCache().length > 0,
    lastSyncAgeMs: Date.now() - getLastSync()
  }

  const ready = checks.rpz && checks.allowlist && checks.lastSyncAgeMs < 600000 // 10 min

  res.writeHead(ready ? 200 : 503, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({
    ready,
    checks,
    timestamp: new Date().toISOString()
  }))
}

async function handleMetrics(req: any, res: any): Promise<void> {
  // Prometheus-style metrics
  const metrics = [
    '# HELP wafi_uptime_ms Edge agent uptime in milliseconds',
    '# TYPE wafi_uptime_ms gauge',
    `wafi_uptime_ms ${Date.now() - startTime}`,
    '',
    '# HELP wafi_rpz_zones Number of RPZ zones loaded',
    '# TYPE wafi_rpz_zones gauge',
    `wafi_rpz_zones ${getCurrentZones().length}`,
    '',
    '# HELP wafi_rpz_records Total RPZ records across all zones',
    '# TYPE wafi_rpz_records gauge',
    `wafi_rpz_records ${getCurrentZones().reduce((sum, z) => sum + z.records.length, 0)}`,
    '',
    '# HELP wafi_allowlist_entries Number of allowlist entries cached',
    '# TYPE wafi_allowlist_entries gauge',
    `wafi_allowlist_entries ${getAllowlistCache().length}`,
    '',
    '# HELP wafi_allowlist_sync_age_ms Time since last allowlist sync',
    '# TYPE wafi_allowlist_sync_age_ms gauge',
    `wafi_allowlist_sync_age_ms ${Date.now() - getLastSync()}`,
    ''
  ].join('\n')

  res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4' })
  res.end(metrics)
}