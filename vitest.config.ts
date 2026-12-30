import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/**/tests/**/*.test.ts', 'apps/**/tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80
      }
    },
    setupFiles: ['./vitest.setup.ts']
  },
  resolve: {
    alias: {
      '@wafi/core': path.resolve(__dirname, 'packages/core/src'),
      '@wafi/sdk': path.resolve(__dirname, 'packages/sdk/src'),
      '@wafi/api': path.resolve(__dirname, 'packages/api/src'),
      '@wafi/ui': path.resolve(__dirname, 'apps/console/src'),
      '@wafi/cli': path.resolve(__dirname, 'packages/cli/src')
    }
  }
})