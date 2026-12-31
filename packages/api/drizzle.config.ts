// wafi-react-api - Drizzle Kit configuration
// Loads packages/api/.env (dotenv default) then reads DATABASE_URL.

import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  driver: 'pg',
  dbCredentials: { connectionString: process.env.DATABASE_URL! }
})
