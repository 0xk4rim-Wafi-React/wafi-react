import { describe, it, expect } from 'vitest'
import { normalizeWebAuthnCredentials } from './credentials.js'

const credential = { id: 'cred-1', publicKey: 'public-key', counter: 1, transports: ['internal'] }

describe('normalizeWebAuthnCredentials', () => {
  it('returns a well-formed array unchanged', () => {
    expect(normalizeWebAuthnCredentials([credential])).toEqual([credential])
  })

  it('parses a JSON string row', () => {
    expect(normalizeWebAuthnCredentials(JSON.stringify([credential]))).toEqual([credential])
  })

  it('flattens nested arrays and string elements', () => {
    expect(normalizeWebAuthnCredentials([JSON.stringify([credential]), {
      id: 'cred-2',
      publicKey: 'second',
      counter: 4
    }])).toEqual([credential, { id: 'cred-2', publicKey: 'second', counter: 4 }])
  })

  it('drops malformed entries', () => {
    expect(normalizeWebAuthnCredentials([{ id: 'missing-public-key' }, null, 'not-json', credential])).toEqual([credential])
  })

  it('returns an empty array for non-array input', () => {
    expect(normalizeWebAuthnCredentials({ id: 'not-an-array' })).toEqual([])
  })
})
