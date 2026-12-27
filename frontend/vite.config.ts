import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { landing } from './landing.ts'
import { pdfFiles } from './pdfFiles.ts'

const backend = { target: process.env.REAL_API ?? 'http://localhost:8080', changeOrigin: false }

export default defineConfig({
  plugins: [react(), tailwindcss(), landing(), pdfFiles()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': backend,
      '/oauth2': backend,
      '/gemumasuta': backend,
      '/mcp': backend,
      '/.well-known/oauth-protected-resource': backend,
      '/.well-known/oauth-authorization-server': backend,
    },
  },
  test: { globals: true, environment: 'jsdom', setupFiles: './src/test/setup.ts', include: ['src/**/*.test.{ts,tsx}'] },
})
