// wafi-react-edge - Edge agent configuration

import { z } from 'zod'

const ConfigSchema = z.object({
  TENANT_ID: z.string().uuid(),
  API_KEY: z.string().min(1),
  API_URL: z.string().url().default('http://localhost:3000'),
  MODE: z.enum(['rpz', 'doh', 'dot', 'edge', 'hybrid']).default('rpz'),

  // RPZ
  RPZ_ZONES: z.string().default('rpz.wafi.local'),
  RPZ_REFRESH_INTERVAL_MS: z.coerce.number().int().positive().default(60000),
  RPZ_NOTIFY_CMD: z.string().optional(), // e.g., "rndc reload"
  RPZ_ZONE_DIR: z.string().default('/etc/wafi/zones'),

  // DoH/DoT
  DOH_LISTEN: z.string().default(':853'),
  DOT_LISTEN: z.string().default(':853'),

  // Edge (JS challenge)
  EDGE_LISTEN: z.string().default(':8080'),
  EDGE_CHALLENGE_PATH: z.string().default('/wafi-challenge'),

  // Metrics
  METRICS_PUSH_INTERVAL_MS: z.coerce.number().int().positive().default(5000),
  METRICS_BATCH_SIZE: z.coerce.number().int().positive().default(100),

  // Allowlist sync
  ALLOWLIST_SYNC_INTERVAL_MS: z.coerce.number().int().positive().default(300000),

  // Health
  HEALTH_LISTEN: z.string().default(':9090'),

  // Logging
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error']).default('info')
})

export type EdgeConfig = z.infer<typeof ConfigSchema>

let cachedConfig: EdgeConfig | null = null

export function getConfig(): EdgeConfig {
  if (cachedConfig) return cachedConfig
  const parsed = ConfigSchema.safeParse(process.env)
  if (!parsed.success) {
    console.error('❌ Invalid edge config:')
    for (const issue of parsed.error.issues) {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`)
    }
    process.exit(1)
  }
  cachedConfig = parsed.data
  return cachedConfig
}

export const config = getConfig()