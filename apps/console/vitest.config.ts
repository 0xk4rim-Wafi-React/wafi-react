// wafi-console - Vitest config

import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['**/*.{test,spec}.?(c|m)[jt]s?(x)'],
    environment: 'node',
    globals: true,
    passWithNoTests: true
  }
})