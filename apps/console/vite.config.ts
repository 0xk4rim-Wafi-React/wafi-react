// wafi-console - Vite config

import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      },
      '/.well-known': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: true
  },
  resolve: {
    alias: {
      '@wafi/core': fileURLToPath(new URL('../../packages/core/src', import.meta.url)),
      '@wafi/sdk': fileURLToPath(new URL('../../packages/sdk/src', import.meta.url))
    }
  }
})