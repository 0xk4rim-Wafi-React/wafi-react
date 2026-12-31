// wafi-react-api - Drizzle Kit configuration
// Requires DATABASE_URL in the environment (see repo root .env).

import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  driver: 'pg',
  dbCredentials: { connectionString: process.env.DATABASE_URL! }
})
