import { test as base, expect } from '@playwright/test';
import { PositionPage } from '../pages/PositionPage';

/**
 * `test` extendido que inyecta el Page Object de `position`.
 * Evita repetir `new PositionPage(page)` en cada test y centraliza la
 * construcción del POM (patrón recomendado por Playwright).
 */
export const test = base.extend<{ positionPage: PositionPage }>({
  positionPage: async ({ page }, use) => {
    await use(new PositionPage(page));
  },
});

export { expect };
