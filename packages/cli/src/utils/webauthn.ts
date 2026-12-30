// wafi-ctl - WebAuthn helper for CLI

export async function promptWebAuthn(): Promise<string> {
  // In production, this would use @simplewebauthn/browser or platform authenticator
  // For now, simulate with a prompt
  console.log('🔐 WebAuthn authentication required')
  console.log('   Please use your security key or platform authenticator')

  // Simulate waiting for WebAuthn
  await new Promise(resolve => setTimeout(resolve, 1000))

  // Return a mock credential ID
  return `cred_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}