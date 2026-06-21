import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object de la interfaz `position` (/positions/:id).
 *
 * IMPORTANTE — estrategia de selección (regla #6, sin suposiciones silenciosas):
 * La aplicación NO se modifica (no se añaden data-testid). Los componentes
 * tampoco exponen roles ARIA propios en columnas/tarjetas. Por tanto, siguiendo
 * la jerarquía data-testid > ARIA > texto y evitando clases generadas/XPath,
 * se usan los hooks ESTABLES que la propia app ya expone:
 *   - Título  → rol ARIA `heading` nivel 2 (la <h2> del positionName).
 *   - Columnas → atributo `data-rbd-droppable-id` que react-beautiful-dnd
 *                inyecta en cada Droppable (StageColumn).
 *   - Tarjetas → atributo `data-rbd-draggable-id` que RBD inyecta en cada
 *                Draggable (CandidateCard).
 *   - El título de cada fase se lee de su cabecera Bootstrap `.card-header`
 *     (clase pública y estable del framework, no generada/hasheada).
 *
 * Drag-and-drop: RBD no soporta el drag HTML5 nativo → se usa su SENSOR DE
 * TECLADO (Space = levantar, flechas = cambiar de columna, Space = soltar,
 * Escape = cancelar). Tras "levantar", se espera al anuncio aria-live de RBD
 * (independiente del idioma) antes de mover, sin usar waitForTimeout.
 */
export class PositionPage {
  readonly page: Page;
  readonly title: Locator;
  readonly columns: Locator;
  readonly cards: Locator;
  /** Región aria-live que RBD rellena al levantar/mover/soltar una tarjeta. */
  private readonly liveRegion: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 2 });
    this.columns = page.locator('[data-rbd-droppable-id]');
    this.cards = page.locator('[data-rbd-draggable-id]');
    this.liveRegion = page.locator('[aria-live="assertive"][aria-atomic="true"]').first();
  }

  async goto(positionId: number | string): Promise<void> {
    await this.page.goto(`/positions/${positionId}`);
  }

  /** Navega y espera a que el tablero esté completamente cargado. */
  async gotoBoard(positionId: number | string, expectedColumns: number): Promise<void> {
    await this.goto(positionId);
    await this.waitForLoaded(expectedColumns);
  }

  /** Espera a que el tablero esté cargado (título + todas las columnas). */
  async waitForLoaded(expectedColumns: number): Promise<void> {
    await expect(this.title).toBeVisible();
    await expect(this.columns).toHaveCount(expectedColumns);
  }

  /** Columna (Droppable) cuya cabecera coincide exactamente con el título dado. */
  column(stageTitle: string): Locator {
    return this.columns.filter({
      has: this.page.locator('.card-header').getByText(stageTitle, { exact: true }),
    });
  }

  /** Tarjeta de un candidato dentro de una columna concreta. */
  cardInColumn(stageTitle: string, candidateName: string): Locator {
    return this.column(stageTitle).locator('[data-rbd-draggable-id]').filter({ hasText: candidateName });
  }

  /** Tarjeta de un candidato en cualquier parte del tablero. */
  card(candidateName: string): Locator {
    return this.cards.filter({ hasText: candidateName });
  }

  /** Orden actual de las fases (izquierda → derecha) según el DOM. */
  private async stageOrder(): Promise<string[]> {
    const titles = await this.page.locator('.card-header').allInnerTexts();
    return titles.map((t) => t.trim());
  }

  /** Levanta la tarjeta con el teclado y espera a que RBD confirme el "lift". */
  private async liftCard(card: Locator): Promise<void> {
    await expect(card).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await card.focus();
    await this.page.keyboard.press('Space');
    // RBD anuncia el lift en la región aria-live; esperar a que tenga texto
    // garantiza que la tarjeta está "levantada" antes de mover (sin timeouts).
    await expect(this.liveRegion).not.toBeEmpty();
  }

  /**
   * Mueve un candidato de una fase a otra mediante el sensor de teclado de RBD.
   * Calcula la distancia entre columnas para emitir las flechas correctas.
   */
  async moveCandidate(candidateName: string, fromStage: string, toStage: string): Promise<void> {
    const order = await this.stageOrder();
    const fromIndex = order.indexOf(fromStage);
    const toIndex = order.indexOf(toStage);

    if (fromIndex === -1 || toIndex === -1) {
      throw new Error(
        `Fase no encontrada en el tablero. from="${fromStage}" to="${toStage}" order=[${order.join(', ')}]`
      );
    }

    await this.liftCard(this.cardInColumn(fromStage, candidateName));

    const steps = Math.abs(toIndex - fromIndex);
    const arrow = toIndex > fromIndex ? 'ArrowRight' : 'ArrowLeft';
    for (let i = 0; i < steps; i++) {
      await this.page.keyboard.press(arrow);
    }

    // Soltar en la columna destino.
    await this.page.keyboard.press('Space');
  }

  /**
   * Levanta una tarjeta y CANCELA el drag con Escape (sin destino).
   * Reproduce el caso `!destination` de onDragEnd → no se envía PUT.
   */
  async startAndCancelDrag(candidateName: string, fromStage: string): Promise<void> {
    await this.liftCard(this.cardInColumn(fromStage, candidateName));
    await this.page.keyboard.press('Escape');
  }
}
