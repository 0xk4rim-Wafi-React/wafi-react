// wafi-react-api - WebAuthn credential normalization
// Older rows, raw SQL writes and double-encoded JSON can leave a string or a
// nested array in the jsonb column. Flatten to the shape the API expects.

export interface StoredWebAuthnCredential {
  id: string
  publicKey: string
  counter: number
  transports?: string[]
}

function isCredential(value: unknown): value is StoredWebAuthnCredential {
  return Boolean(value) &&
    typeof value === 'object' &&
    typeof (value as StoredWebAuthnCredential).id === 'string' &&
    typeof (value as StoredWebAuthnCredential).publicKey === 'string' &&
    typeof (value as StoredWebAuthnCredential).counter === 'number'
}

export function normalizeWebAuthnCredentials(value: unknown): StoredWebAuthnCredential[] {
  let current = value
  if (typeof current === 'string') {
    try {
      current = JSON.parse(current)
    } catch {
      return []
    }
  }
  if (!Array.isArray(current)) return []

  const result: StoredWebAuthnCredential[] = []
  for (const entry of current) {
    if (isCredential(entry)) {
      result.push({
        id: entry.id,
        publicKey: entry.publicKey,
        counter: entry.counter,
        ...(Array.isArray(entry.transports) ? { transports: entry.transports } : {})
      })
      continue
    }
    if (typeof entry === 'string' || Array.isArray(entry)) {
      result.push(...normalizeWebAuthnCredentials(entry))
    }
  }
  return result
}
