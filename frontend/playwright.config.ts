import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración de Playwright para los tests E2E de la interfaz `position`.
 *
 * Notas de ajuste al proyecto real:
 * - El frontend es Create React App y arranca en el puerto 3000 (README.md).
 * - Los tests son herméticos: interceptan el backend con page.route, por lo que
 *   NO requieren levantar el backend (3010) ni PostgreSQL.
 * - `webServer` arranca el dev server de CRA con BROWSER=none para que no intente
 *   abrir una pestaña del navegador en CI/local.
 */
export default defineConfig({
  testDir: './tests/e2e',
  // Cada test es independiente; permitimos paralelismo total.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    // Trazas y capturas solo cuando un test falla (requisito de la Fase 2).
    // 'retain-on-failure' conserva la traza ante cualquier fallo, incluso con retries=0
    // (a diferencia de 'on-first-retry', que requeriría un reintento para grabarla).
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    // En local: dev server de CRA (recarga rápida).
    // En CI: build de producción servido como estático (más cercano a producción).
    command: process.env.CI
      ? 'npm run build && npx serve -s build -l 3000'
      : 'npm start',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    // CRA puede tardar en compilar/construir la primera vez.
    timeout: 180_000,
    env: {
      // Evita que CRA abra el navegador y trate los warnings como errores.
      BROWSER: 'none',
      CI: 'false',
    },
  },
});
