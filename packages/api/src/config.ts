// wafi-react-api - Configuration
// Environment-based config with validation.

import { z } from 'zod'

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error']).default('info'),

  // Database
  DATABASE_URL: z.string().url(),

  // JWT / OIDC
  JWT_SECRET: z.string().min(32),
  JWT_ISSUER: z.string().default('wafi-react'),
  JWT_AUDIENCE: z.string().default('wafi-react-api'),
  OIDC_DISCOVERY_URL: z.string().url().optional(),
  OIDC_CLIENT_ID: z.string().optional(),
  OIDC_CLIENT_SECRET: z.string().optional(),

  // Signing keys (JWS Ed25519)
  SIGNING_KEY_KID: z.string().default('wafi-1'),
  SIGNING_PRIVATE_KEY: z.string().min(64), // Base64 encoded Ed25519 private key
  SIGNING_PUBLIC_KEY: z.string().min(64),  // Base64 encoded Ed25519 public key
  KEY_ROTATION_GRACE_HOURS: z.coerce.number().int().positive().default(24),

  // Allowlist sync
  ALLOWLIST_GIT_REPO: z.string().url().optional(),
  ALLOWLIST_GIT_BRANCH: z.string().default('main'),
  ALLOWLIST_GIT_PATH: z.string().default('allowlist.yaml'),
  ALLOWLIST_SYNC_INTERVAL_MS: z.coerce.number().int().positive().default(300000), // 5 min

  // Manifest TTL defaults
  DEFAULT_TTL_SEC: z.coerce.number().int().min(300).max(86400).default(3600),

  // Rate limiting
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),

  // CORS
  CORS_ORIGIN: z.string().default('*'),

  // API base URL for SDK
  API_BASE_URL: z.string().url().default('http://localhost:3000')
})

export type Config = z.infer<typeof ConfigSchema>

let cachedConfig: Config | null = null

export function getConfig(): Config {
  if (cachedConfig) return cachedConfig

  const parsed = ConfigSchema.safeParse(process.env)
  if (!parsed.success) {
    console.error('❌ Invalid configuration:')
    for (const issue of parsed.error.issues) {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`)
    }
    process.exit(1)
  }

  cachedConfig = parsed.data
  return cachedConfig
}

export const config = getConfig()