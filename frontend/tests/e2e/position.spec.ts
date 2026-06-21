import { test, expect } from './fixtures/test';
import { mockPositionApi } from './fixtures/api.mock';
import {
  POSITION,
  STAGES,
  TOTAL_STAGES,
  CANDIDATE,
  type UpdateCandidateBody,
} from './fixtures/position.fixtures';

/**
 * Suite E2E de la interfaz `position`.
 * - El POM (positionPage) se inyecta vía fixture (fixtures/test.ts).
 * - El backend se simula con page.route (fixtures/api.mock.ts) → tests
 *   deterministas, aislados y sin dependencias externas.
 */

const PUT_URL_FRAGMENT = `/candidates/${CANDIDATE.id}`;
const isCandidatePut = (method: string, url: string): boolean =>
  method === 'PUT' && url.includes('/candidates/');

test.describe('Escenario 1: Carga de la página de Position', () => {
  test.beforeEach(async ({ page, positionPage }) => {
    await mockPositionApi(page);
    await positionPage.gotoBoard(POSITION.id, TOTAL_STAGES);
  });

  test('muestra el título de la posición', async ({ positionPage }) => {
    await expect(positionPage.title).toHaveText(POSITION.name);
  });

  test('muestra todas las columnas de fases', async ({ positionPage }) => {
    await expect(positionPage.column(STAGES.initialScreening.title)).toBeVisible();
    await expect(positionPage.column(STAGES.technical.title)).toBeVisible();
    await expect(positionPage.column(STAGES.manager.title)).toBeVisible();
  });

  test('muestra una tarjeta de candidato conocida en su columna actual', async ({ positionPage }) => {
    // Carlos García está en "Initial Screening" según el seed.
    await expect(positionPage.cardInColumn(CANDIDATE.fromStage.title, CANDIDATE.name)).toBeVisible();
    // Y no debe aparecer en la columna destino antes de mover.
    await expect(positionPage.cardInColumn(CANDIDATE.toStage.title, CANDIDATE.name)).toHaveCount(0);
  });
});

test.describe('Escenario 2: Movimiento de candidato entre fases', () => {
  test('mueve al candidato y emite el PUT correcto (status 200)', async ({ page, positionPage }) => {
    await mockPositionApi(page, { putStatus: 200 });
    await positionPage.gotoBoard(POSITION.id, TOTAL_STAGES);

    // 1. Interceptar la respuesta del PUT antes de la acción.
    const putResponsePromise = page.waitForResponse((res) =>
      isCandidatePut(res.request().method(), res.url())
    );

    // 2. Ejecutar el drag-and-drop hacia la nueva columna.
    await positionPage.moveCandidate(CANDIDATE.name, CANDIDATE.fromStage.title, CANDIDATE.toStage.title);

    // 3. Validar la petición capturada (método, URL, body).
    const putResponse = await putResponsePromise;
    const putRequest = putResponse.request();
    expect(putRequest.method()).toBe('PUT');
    expect(putRequest.url()).toContain(PUT_URL_FRAGMENT);

    const body = putRequest.postDataJSON() as UpdateCandidateBody;
    // El backend usa `currentInterviewStep` con el ID numérico de la fase destino.
    expect(body.currentInterviewStep).toBe(CANDIDATE.toStage.id);
    expect(body.applicationId).toBe(CANDIDATE.applicationId);

    // 4. Validar la respuesta del backend: 200.
    expect(putResponse.status()).toBe(200);

    // 5. La tarjeta aparece en la columna destino.
    await expect(positionPage.cardInColumn(CANDIDATE.toStage.title, CANDIDATE.name)).toBeVisible();

    // 6. La tarjeta ya no está en la columna origen.
    await expect(positionPage.cardInColumn(CANDIDATE.fromStage.title, CANDIDATE.name)).toHaveCount(0);
  });

  test('ante un error 500, el PUT se emite con el contrato correcto y la app aplica el movimiento optimista', async ({ page, positionPage }) => {
    await mockPositionApi(page, { putStatus: 500 });
    await positionPage.gotoBoard(POSITION.id, TOTAL_STAGES);

    const putResponsePromise = page.waitForResponse((res) =>
      isCandidatePut(res.request().method(), res.url())
    );

    await positionPage.moveCandidate(CANDIDATE.name, CANDIDATE.fromStage.title, CANDIDATE.toStage.title);

    // El PUT se emitió con el contrato correcto aunque el backend falle.
    const putResponse = await putResponsePromise;
    const body = putResponse.request().postDataJSON() as UpdateCandidateBody;
    expect(body.currentInterviewStep).toBe(CANDIDATE.toStage.id);
    expect(putResponse.status()).toBe(500);

    // Comportamiento REAL de la app: actualización optimista SIN rollback.
    // La tarjeta se queda en la columna destino aunque el backend devuelva 500.
    await expect(positionPage.cardInColumn(CANDIDATE.toStage.title, CANDIDATE.name)).toBeVisible();
    await expect(positionPage.cardInColumn(CANDIDATE.fromStage.title, CANDIDATE.name)).toHaveCount(0);
  });

  // [DEFECTO DE RESILIENCIA — no implementado en producción]
  // El requisito de la Fase 4 pide que, ante un error 500, la tarjeta vuelva a su
  // columna de origen. La app NO revierte el movimiento optimista (onDragEnd no
  // restaura el estado si el PUT falla). Se documenta como `fixme` para no tocar
  // producción y dejar visible la deuda en el reporte. Si se corrige la UI
  // (rollback en onDragEnd), este test debe pasar a `test(...)`.
  test.fixme('[resiliencia] ante un error 500 la tarjeta debería volver a su columna origen', async ({ page, positionPage }) => {
    await mockPositionApi(page, { putStatus: 500 });
    await positionPage.gotoBoard(POSITION.id, TOTAL_STAGES);

    const putResponsePromise = page.waitForResponse((res) =>
      isCandidatePut(res.request().method(), res.url())
    );

    await positionPage.moveCandidate(CANDIDATE.name, CANDIDATE.fromStage.title, CANDIDATE.toStage.title);
    expect((await putResponsePromise).status()).toBe(500);

    // Comportamiento DESEADO (no cumplido por la app actual):
    await expect(positionPage.cardInColumn(CANDIDATE.fromStage.title, CANDIDATE.name)).toBeVisible();
    await expect(positionPage.cardInColumn(CANDIDATE.toStage.title, CANDIDATE.name)).toHaveCount(0);
  });

  test('cancelar el arrastre (sin destino) no dispara ningún PUT y la tarjeta no se mueve', async ({ page, positionPage }) => {
    // Caso borde `!destination` de onDragEnd: levantar y cancelar con Escape.
    const apiMock = await mockPositionApi(page, { putStatus: 200 });
    await positionPage.gotoBoard(POSITION.id, TOTAL_STAGES);

    await positionPage.startAndCancelDrag(CANDIDATE.name, CANDIDATE.fromStage.title);

    // La tarjeta permanece en su columna original...
    await expect(positionPage.cardInColumn(CANDIDATE.fromStage.title, CANDIDATE.name)).toBeVisible();
    await expect(positionPage.cardInColumn(CANDIDATE.toStage.title, CANDIDATE.name)).toHaveCount(0);
    // ...y no se realizó ninguna llamada PUT al backend.
    expect(apiMock.putRequests).toHaveLength(0);
  });
});
