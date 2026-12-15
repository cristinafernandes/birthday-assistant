import { defineConfig, devices } from '@playwright/test'
import path from 'node:path'

// Own ports and database, so e2e runs never touch the development data.
const API_URL = 'http://127.0.0.1:8011'
const WEB_URL = 'http://localhost:5174'
const FAKE_OPENROUTER = 'http://127.0.0.1:8012'
const DATABASE_URL = 'postgresql+psycopg://birthdays:birthdays@localhost:5432/birthdays_e2e'

// The browser's microphone plays this recording, saying "Add Ana, born on the twelfth of May."
const SPOKEN = path.resolve('tests/fixtures/add-ana.wav')

export default defineConfig({
  testDir: 'e2e',
  workers: 1, // tests share one database
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    permissions: ['microphone'],
    launchOptions: {
      args: [
        '--use-fake-ui-for-media-stream',
        '--use-fake-device-for-media-stream',
        `--use-file-for-fake-audio-capture=${SPOKEN}`,
      ],
    },
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: [
    {
      command: 'uv run python e2e/helpers/fake_openrouter.py 8012',
      url: `${FAKE_OPENROUTER}/health`,
    },
    {
      command: 'uv run alembic upgrade head && uv run uvicorn app.main:app --port 8011',
      url: `${API_URL}/api/health`,
      env: {
        DATABASE_URL,
        APP_PASSCODE: 'e2e-passcode',
        OPENROUTER_API_KEY: 'e2e-key',
        OPENROUTER_BASE_URL: `${FAKE_OPENROUTER}/api/v1`,
        WHISPER_MODEL: 'base',
      },
    },
    {
      // The built app, because Vite allows only one dev server per project.
      command: 'npm run build && npm run preview -w frontend -- --port 5174',
      url: WEB_URL,
      env: { API_URL },
    },
  ],
})
