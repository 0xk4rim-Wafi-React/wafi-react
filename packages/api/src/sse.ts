// wafi-react-api - Server-Sent Events for real-time metrics
// Sparklines 1Hz, alert stream, connection management.

import { FastifyInstance } from 'fastify'
import { Readable } from 'stream'

// ============================================================================
// Types
// ============================================================================

export interface SSEClient {
  readonly id: string
  readonly tenantId: string
  readonly revisionId?: string
  readonly controller: ReadableStreamDefaultController
  readonly connectedAt: Date
}

export interface SparklinePoint {
  readonly timestamp: string
  readonly blockedCount: number
  readonly nxdomainCount: number
  readonly httpErrors: number
  readonly latencyP50: number
  readonly latencyP95: number
  readonly falsePositiveEstimate: number
}

export interface AlertEvent {
  readonly id: string
  readonly revisionId: string
  readonly type: 'c2' | 'dga' | 'nxdomain' | 'geoip' | 'exfil'
  readonly source: string
  readonly target: string
  readonly severity: 'low' | 'medium' | 'high' | 'critical'
  readonly matchedRuleId?: string
  readonly action?: 'nxdomain' | 'drop' | 'challenge' | 'lockdown'
  readonly timestamp: string
}

// ============================================================================
// Connection registry
// ============================================================================

const clients = new Map<string, SSEClient>()
const tenantClients = new Map<string, Set<string>>() // tenantId -> Set<clientId>
const revisionClients = new Map<string, Set<string>>() // revisionId -> Set<clientId>

function generateClientId(): string {
  return `sse_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

// ============================================================================
// SSE stream creation
// ============================================================================

export function createSSEStream(
  tenantId: string,
  revisionId?: string
): { stream: ReadableStream; clientId: string; close: () => void } {
  const clientId = generateClientId()
  let controller: ReadableStreamDefaultController | null = null

  const stream = new ReadableStream({
    start(c) {
      controller = c
      // Send initial connection event
      c.enqueue(formatEvent('connected', { clientId, timestamp: new Date().toISOString() }))
    },
    cancel() {
      removeClient(clientId)
    }
  })

  const client: SSEClient = {
    id: clientId,
    tenantId,
    revisionId,
    controller: controller!,
    connectedAt: new Date()
  }

  clients.set(clientId, client)
  if (!tenantClients.has(tenantId)) tenantClients.set(tenantId, new Set())
  tenantClients.get(tenantId)!.add(clientId)
  if (revisionId) {
    if (!revisionClients.has(revisionId)) revisionClients.set(revisionId, new Set())
    revisionClients.get(revisionId)!.add(clientId)
  }

  const close = () => {
    removeClient(clientId)
  }

  return { stream, clientId, close }
}

function removeClient(clientId: string): void {
  const client = clients.get(clientId)
  if (!client) return

  clients.delete(clientId)
  tenantClients.get(client.tenantId)?.delete(clientId)
  if (client.revisionId) {
    revisionClients.get(client.revisionId)?.delete(client.revisionId)
  }
}

// ============================================================================
// Broadcast functions
// ============================================================================

export function broadcastSparkline(tenantId: string, point: SparklinePoint): void {
  const clientIds = tenantClients.get(tenantId)
  if (!clientIds) return

  const event = formatEvent('sparkline', point)
  for (const clientId of clientIds) {
    const client = clients.get(clientId)
    if (client && !client.controller.desiredSize) {
      try {
        client.controller.enqueue(event)
      } catch {
        removeClient(clientId)
      }
    }
  }
}

export function broadcastAlert(tenantId: string, alert: AlertEvent): void {
  const clientIds = tenantClients.get(tenantId)
  if (!clientIds) return

  const event = formatEvent('alert', alert)
  for (const clientId of clientIds) {
    const client = clients.get(clientId)
    if (client) {
      try {
        client.controller.enqueue(event)
      } catch {
        removeClient(clientId)
      }
    }
  }
}

export function broadcastRevisionUpdate(revisionId: string, data: unknown): void {
  const clientIds = revisionClients.get(revisionId)
  if (!clientIds) return

  const event = formatEvent('revision_update', data)
  for (const clientId of clientIds) {
    const client = clients.get(clientId)
    if (client) {
      try {
        client.controller.enqueue(event)
      } catch {
        removeClient(clientId)
      }
    }
  }
}

// ============================================================================
// Fastify plugin registration
// ============================================================================

export async function registerSSE(app: FastifyInstance) {
  // Metrics stream endpoint
  app.get('/api/v1/metrics/stream', async (request, reply) => {
    const tenantId = request.tenantId
    if (!tenantId) {
      return reply.code(401).send({ error: 'Authentication required' })
    }

    const query = request.query as { revision_id?: string }
    const revisionId = query.revision_id

    const { stream, close } = createSSEStream(tenantId, revisionId)

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    })

    // Pipe stream to response
    const reader = stream.getReader()
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        reply.raw.write(value)
      }
    } catch {
      // Client disconnected
    } finally {
      close()
      reader.releaseLock()
    }
  })

  // Alert stream endpoint (alternative)
  app.get('/api/v1/alerts/stream', async (request, reply) => {
    const tenantId = request.tenantId
    if (!tenantId) {
      return reply.code(401).send({ error: 'Authentication required' })
    }

    const { stream, close } = createSSEStream(tenantId)

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    })

    const reader = stream.getReader()
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        reply.raw.write(value)
      }
    } catch {
      // Client disconnected
    } finally {
      close()
      reader.releaseLock()
    }
  })

  // Admin: list active connections
  app.get('/api/v1/admin/sse/connections', { preHandler: [app.requireAdmin()] }, async () => {
    return {
      total: clients.size,
      byTenant: Object.fromEntries(
        Array.from(tenantClients.entries()).map(([tenantId, ids]) => [tenantId, ids.size])
      ),
      byRevision: Object.fromEntries(
        Array.from(revisionClients.entries()).map(([revId, ids]) => [revId, ids.size])
      )
    }
  })
}

// ============================================================================
// Event formatting
// ============================================================================

function formatEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
}

// ============================================================================
// Periodic heartbeat (keep connections alive)
// ============================================================================

setInterval(() => {
  const event = formatEvent('heartbeat', { timestamp: new Date().toISOString() })
  for (const client of clients.values()) {
    try {
      client.controller.enqueue(event)
    } catch {
      removeClient(client.id)
    }
  }
}, 30000) // Every 30 seconds