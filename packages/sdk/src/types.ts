// wafi-react-sdk - SDK types
// Re-exports core types + SDK-specific types.

export * from '@wafi/core'

export interface SDKConfig {
  readonly key: string // wafi_live_*
  readonly domain: string
  readonly mode: 'observe' | 'challenge' | 'lockdown'
  readonly failSafe: 'open' | 'closed' // data-fail-safe attribute
  readonly endpoint?: string // Override default API endpoint
}

export interface ChallengeContext {
  readonly timestamp: number
  readonly nonce: string
  readonly referrer: string
  readonly userAgent: string
}

export interface LockdownContext {
  readonly revisionId: string
  readonly reason: string
  readonly retryAfter: number // seconds
}

export type SDKEvent =
  | { type: 'init'; config: SDKConfig }
  | { type: 'challenge'; context: ChallengeContext }
  | { type: 'lockdown'; context: LockdownContext }
  | { type: 'allow'; reason: string }
  | { type: 'error'; error: Error }

export interface EdgeHeaders {
  readonly 'X-Wafi-Key': string
  readonly 'X-Wafi-Mode': 'observe' | 'challenge' | 'lockdown'
  readonly 'X-Wafi-Revision'?: string
  readonly 'X-Wafi-Protected'?: string
}