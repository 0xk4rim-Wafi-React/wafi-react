// wafi-react-edge - Metrics push
// Collects local counters, pushes to API every 5s (batched).

import { config } from './config'

interface MetricPoint {
  timestamp: string
  blockedCount: number
  nxdomainCount: number
  httpErrors: number
  latencyP50: number
  latencyP95: number
  falsePositiveEstimate: number
  revisionId: string
}

let metricsBuffer: MetricPoint[] = []
let currentRevisionId = ''
let counters = {
  blocked: 0,
  nxdomain: 0,
  httpErrors: 0,
  latencies: [] as number[]
}

export async function startMetricsPush(): Promise<void> {
  console.log('📊 Starting metrics push...')

  // Fetch initial revision
  await fetchCurrentRevision()

  // Periodic push
  setInterval(async () => {
    try {
      await pushMetrics()
    } catch (error) {
      console.error('❌ Metrics push error:', error)
    }
  }, config.METRICS_PUSH_INTERVAL_MS)
}

async function fetchCurrentRevision(): Promise<void> {
  try {
    const response = await fetch(`${config.API_URL}/api/v1/policies/current`, {
      headers: { 'Authorization': `Bearer ${config.API_KEY}` }
    })
    if (response.ok) {
      const policy = await response.json()
      currentRevisionId = policy.currentRevisionId || ''
    }
  } catch {
    // Ignore, will retry
  }
}

function recordBlock(): void {
  counters.blocked++
}

function recordNXDOMAIN(): void {
  counters.nxdomain++
}

function recordHTTPError(): void {
  counters.httpErrors++
}

function recordLatency(ms: number): void {
  counters.latencies.push(ms)
  if (counters.latencies.length > 1000) counters.latencies.shift()
}

function calculatePercentile(arr: number[], p: number): number {
  if (arr.length === 0) return 0
  const sorted = [...arr].sort((a, b) => a - b)
  const idx = Math.ceil(p / 100 * sorted.length) - 1
  const value = sorted[Math.max(0, idx)]
  return value !== undefined ? value : 0
}

async function pushMetrics(): Promise<void> {
  if (metricsBuffer.length === 0 && counters.blocked === 0 && counters.nxdomain === 0 && counters.httpErrors === 0) {
    return // Nothing to send
  }

  const point: MetricPoint = {
    timestamp: new Date().toISOString(),
    blockedCount: counters.blocked,
    nxdomainCount: counters.nxdomain,
    httpErrors: counters.httpErrors,
    latencyP50: calculatePercentile(counters.latencies, 50),
    latencyP95: calculatePercentile(counters.latencies, 95),
    falsePositiveEstimate: 0, // Would need allowlist match tracking
    revisionId: currentRevisionId
  }

  metricsBuffer.push(point)

  // Flush if buffer full
  if (metricsBuffer.length >= config.METRICS_BATCH_SIZE) {
    await flushMetrics()
  }
}

async function flushMetrics(): Promise<void> {
  if (metricsBuffer.length === 0) return

  const payload = [...metricsBuffer]
  metricsBuffer = []

  try {
    await fetch(`${config.API_URL}/api/v1/agents/metrics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.API_KEY}`
      },
      body: JSON.stringify(payload)
    })
  } catch (error) {
    // Re-buffer on failure
    metricsBuffer.unshift(...payload)
    throw error
  }
}

// Export for instrumentation
export const metrics = {
  recordBlock,
  recordNXDOMAIN,
  recordHTTPError,
  recordLatency,
  flush: flushMetrics
}