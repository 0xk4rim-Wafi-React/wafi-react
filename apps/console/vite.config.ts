// wafi-console - Vite config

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
      '@wafi/core': '/home/karim/wafi-react/packages/core/src',
      '@wafi/sdk': '/home/karim/wafi-react/packages/sdk/src'
    }
  }
})