import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 3100)

const built = `node_modules/.e2e/${port}`

export default defineConfig({
  testDir: './e2e',
  outputDir: `test-results/runs/${port}`,
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  webServer: {
    command: `pnpm exec vite build --outDir ${built} --emptyOutDir && pnpm exec vite preview --outDir ${built} --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
  },
})
