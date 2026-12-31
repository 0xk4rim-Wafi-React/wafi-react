// wafi-react-api - Idempotent development seed
// Usage: pnpm db:seed (SEED_PASSWORD overrides the default demo password)

import 'dotenv/config'
import { db, closeDb } from '../src/db.js'
import { tenants, users } from '../src/schema.js'
import { hashPassword } from '../src/login.js'

const TENANT_ID = '00000000-0000-0000-0000-000000000001'
const PASSWORD = process.env.SEED_PASSWORD ?? 'admin123'

const DEMO_USERS = [
  { id: '00000000-0000-0000-0000-000000000001', email: 'admin@demo.local', name: 'Admin', role: 'admin' },
  { id: '00000000-0000-0000-0000-000000000002', email: 'operator@demo.local', name: 'Operator', role: 'operator' },
  { id: '00000000-0000-0000-0000-000000000003', email: 'approver@demo.local', name: 'Approver', role: 'approver' },
  { id: '00000000-0000-0000-0000-000000000004', email: 'viewer@demo.local', name: 'Viewer', role: 'viewer' }
] as const

async function main(): Promise<void> {
  await db.insert(tenants).values({ id: TENANT_ID, name: 'Demo Tenant' }).onConflictDoNothing()

  for (const user of DEMO_USERS) {
    const passwordHash = await hashPassword(PASSWORD)
    await db.insert(users).values({
      id: user.id,
      tenantId: TENANT_ID,
      email: user.email,
      name: user.name,
      role: user.role,
      passwordHash
    }).onConflictDoUpdate({
      target: [users.email, users.tenantId],
      set: { name: user.name, role: user.role, passwordHash, updatedAt: new Date() }
    })
    console.log(`seeded ${user.email} (${user.role})`)
  }
}

main()
  .catch((error) => {
    console.error('seed failed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
