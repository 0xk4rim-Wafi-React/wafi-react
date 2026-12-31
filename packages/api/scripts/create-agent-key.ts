// wafi-react-api - Create an agent API key
// Usage: pnpm db:agent-key [name] [tenantId]

import 'dotenv/config'
import { db, closeDb } from '../src/db.js'
import { createApiKey } from '../src/apiKeys.js'

const name = process.argv[2] ?? 'edge-local'
const tenantId = process.argv[3] ?? '00000000-0000-0000-0000-000000000001'

async function main(): Promise<void> {
  const { key, apiKey } = await createApiKey(tenantId, name)
  console.log(JSON.stringify({
    id: apiKey.id,
    name: apiKey.name,
    prefix: apiKey.prefix,
    key,
    warning: 'This key is shown once. Store it securely.'
  }, null, 2))
}

main()
  .catch((error) => {
    console.error('Failed to create agent key:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
