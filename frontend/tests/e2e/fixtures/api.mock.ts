import type { Page, Request, Route } from '@playwright/test';
import {
  interviewFlowResponse,
  candidatesResponse,
  candidateDetailResponse,
} from './position.fixtures';

/**
 * Mocking de RED para la interfaz `position` (separado de los datos).
 *
 * Hace los tests herméticos: no requieren backend (3010) ni PostgreSQL.
 * Debe invocarse ANTES de navegar, ya que los GET se disparan al montar.
 */

export interface MockPositionApiOptions {
  /** Status con el que responde el PUT /candidates/:id (por defecto 200). */
  putStatus?: number;
}

export interface PositionApiMock {
  /** Requests PUT interceptadas, en orden de llegada (para aserciones). */
  readonly putRequests: Request[];
}

export async function mockPositionApi(
  page: Page,
  options: MockPositionApiOptions = {}
): Promise<PositionApiMock> {
  const { putStatus = 200 } = options;
  const putRequests: Request[] = [];

  // GET interviewFlow (el frontend pide la ruta con 'F' mayúscula).
  await page.route('**/positions/*/interviewFlow', (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(interviewFlowResponse),
    })
  );

  // GET candidates de la posición.
  await page.route('**/positions/*/candidates', (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(candidatesResponse),
    })
  );

  // PUT /candidates/:id (mover de fase) y GET /candidates/:id (detalle).
  await page.route('**/candidates/*', async (route: Route) => {
    const request = route.request();

    if (request.method() === 'PUT') {
      putRequests.push(request);
      const isSuccess = putStatus >= 200 && putStatus < 300;
      await route.fulfill({
        status: putStatus,
        contentType: 'application/json',
        body: JSON.stringify(
          isSuccess
            ? { message: 'Candidate stage updated successfully', data: {} }
            : { message: 'Error updating candidate stage', error: 'Internal Server Error' }
        ),
      });
      return;
    }

    // GET detalle del candidato → stub completo (evita romper CandidateDetails).
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(candidateDetailResponse),
    });
  });

  return { putRequests };
}
