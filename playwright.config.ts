import { defineConfig, devices } from '@playwright/test'

// Own ports and database, so e2e runs never touch the development data.
const API_URL = 'http://127.0.0.1:8011'
const WEB_URL = 'http://localhost:5174'
const DATABASE_URL = 'postgresql+psycopg://birthdays:birthdays@localhost:5432/birthdays_e2e'

export default defineConfig({
  testDir: 'e2e',
  workers: 1, // tests share one database
  use: { baseURL: WEB_URL, trace: 'retain-on-failure' },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: [
    {
      command: 'uv run alembic upgrade head && uv run uvicorn app.main:app --port 8011',
      url: `${API_URL}/api/health`,
      env: { DATABASE_URL, APP_PASSCODE: 'e2e-passcode' },
    },
    {
      // The built app, because Vite allows only one dev server per project.
      command: 'npm run build && npm run preview -w frontend -- --port 5174',
      url: WEB_URL,
      env: { API_URL },
    },
  ],
})
