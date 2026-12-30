// wafi-react-api - Database layer (Drizzle + Postgres)
// Schema definitions and query helpers.

import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema.js'
import { config } from './config.js'

// Connection pool
const sql = postgres(config.DATABASE_URL, {
  max: 10,
  idle_timeout: 30,
  connect_timeout: 10,
  prepare: false
})

export const db = drizzle(sql, { schema })

export async function closeDb() {
  await sql.end()
}

// Re-export schema for convenience
export * from './schema.js'