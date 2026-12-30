import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { landing } from './landing.ts'
import { pages } from './pages.ts'
import { pdfFiles } from './pdfFiles.ts'

const backend = { target: process.env.REAL_API ?? 'http://localhost:8080', changeOrigin: false }

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/** Only the build that tests faces knows the made-up ones. */
const madeUpFaces = { find: /^@\/faces$/, replacement: here('./e2e/faces/index.ts') }

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), landing(), pages(), pdfFiles()],
  resolve: { alias: [...(mode === 'faces' ? [madeUpFaces] : []), { find: '@', replacement: here('./src') }] },
  /** A face brings many letters, and most pages need the letters of one. */
  build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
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
}))
