import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 3100)
const FACES = /faces\.spec\.ts$/

const serve = (at: number, mode: string) => {
  const folder = `node_modules/.e2e/${at}`
  return {
    command: `pnpm exec vite build --mode ${mode} --outDir ${folder} --emptyOutDir && pnpm exec vite preview --mode ${mode} --outDir ${folder} --port ${at} --strictPort`,
    url: `http://localhost:${at}`,
    reuseExistingServer: true,
  }
}

export default defineConfig({
  testDir: './e2e',
  outputDir: `test-results/runs/${port}`,
  fullyParallel: true,
  /** The machines of GitHub have few cores, and tests that wait for each other run out of time. */
  workers: process.env.GITHUB_ACTIONS ? 2 : 4,
  timeout: 30_000,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'app', testIgnore: FACES },
    /** The same app, with two faces more that are made up. */
    { name: 'faces', testMatch: FACES, use: { baseURL: `http://localhost:${port + 1}` } },
  ],
  webServer: [serve(port, 'production'), serve(port + 1, 'faces')],
})
