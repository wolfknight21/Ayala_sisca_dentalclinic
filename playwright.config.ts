import { defineConfig } from "@playwright/test"

// Las pruebas crean y borran datos: solo se ejecutan contra un Supabase local.
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: `http://127.0.0.1:3000${process.env.NEXT_PUBLIC_RUTA_BASE ?? ""}/`,
    locale: "es-GT",
    timezoneId: "America/Guatemala",
    screenshot: "only-on-failure",
    launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
  },
  webServer: { command: "pnpm start", url: `http://127.0.0.1:3000${process.env.NEXT_PUBLIC_RUTA_BASE ?? ""}/`, reuseExistingServer: true },
})
