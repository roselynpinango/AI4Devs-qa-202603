# Prompts del ejercicio — Pruebas E2E Playwright (interfaz `position`)

> Renombra este archivo a `prompts-[TUS-INICIALES].md` según la convención del ejercicio.
> Herramienta usada en todos los prompts: **Claude Code (modelo Claude Opus 4.8)**.

---

## Prompt 1 — Implementación completa de la suite E2E

**Herramienta:** Claude Code (Opus 4.8)

**Prompt completo:**

```
Actúa como un Senior QA Automation Engineer especialista en Playwright.
Implementa pruebas E2E con Playwright para la interfaz `position` siguiendo
estas fases:
  Fase 1 — Exploración obligatoria del proyecto (config existente, framework UI,
           ruta del router, fases/columnas, atributos de selección, mecanismo
           drag-and-drop, firma del endpoint PUT /candidate/:id, puerto del
           frontend, datos de prueba).
  Fase 2 — Configurar Playwright en /frontend (testDir ./tests/e2e, baseURL real,
           reporter HTML + list, screenshots/traces solo en fallo, un proyecto
           Chromium, webServer).
  Fase 3 — Arquitectura: Page Object (PositionPage.ts), fixtures
           (position.fixtures.ts) y spec (position.spec.ts).
  Fase 4 — Escenario 1 (carga: título, columnas, tarjeta conocida) y Escenario 2
           (movimiento entre fases interceptando PUT + test de error 500).
  Fase 5 — Scripts npm (e2e headless, UI, solo position, abrir reporte).
  Fase 6 — Documentar prompts en /prompts.
  Fase 7 — Green Loop: iterar hasta que todos los tests pasen en verde.
  Reglas: selectores data-testid > ARIA > texto; sin waitForTimeout; tests
  aislados; TypeScript estricto (sin any); el código real manda sobre el prompt.
```

**Resultado obtenido:**

- **Exploración (Fase 1):** se detectó que el proyecto es **React (Create React App)**,
  ruta `/positions/:id`, drag-and-drop con **react-beautiful-dnd**, frontend en el
  **puerto 3000** y backend en 3010. No existía configuración previa de Playwright
  ni `node_modules` instalados.
- **Divergencias frente al prompt (documentadas):**
  - El endpoint real es `PUT /candidates/:id` (plural), no `/candidate/:id`.
  - El body es `{ applicationId: number, currentInterviewStep: number }`; el campo
    de fase es `currentInterviewStep` con el **ID numérico** de la etapa destino
    (no el nombre).
  - Los componentes **no exponían ningún `data-testid`**.
- **Decisiones de ingeniería aplicadas:**
  - Se añadieron `data-testid` mínimos a `PositionDetails.js`, `StageColumn.js` y
    `CandidateCard.js` (la regla #1 exige prioridad de `data-testid`).
  - Tests **herméticos** con `page.route`: se simulan los GET de `interviewFlow` y
    `candidates` y el `PUT`, de modo que los tests no requieren backend ni base de
    datos y son deterministas.
  - El drag-and-drop se ejecuta con el **sensor de teclado de RBD**
    (Space → flechas → Space), el método fiable y sin `waitForTimeout`.
- Se generaron: `playwright.config.ts`, `tests/e2e/pages/PositionPage.ts`,
  `tests/e2e/fixtures/position.fixtures.ts`, `tests/e2e/position.spec.ts` y los
  scripts npm.
- **Green Loop:** `5 passed (0 failed)` en la primera iteración.

---

## Prompt 2 — Defecto de resiliencia detectado y corregido

**Herramienta:** Claude Code (Opus 4.8)

**Prompt completo (derivado del Escenario 2):**

```
Añade un segundo test que simule un error 500 del backend al mover y valide que
la tarjeta permanece en su columna original (resiliencia UI).
```

**Resultado obtenido:**

- Al analizar `PositionDetails.js` se detectó que el `onDragEnd` original aplicaba
  el movimiento de forma **optimista** y, ante un fallo del backend, **solo hacía
  `console.error` sin revertir** la tarjeta. Es decir, el comportamiento de
  resiliencia que pide el ejercicio **no existía** (defecto real).
- Corrección mínima aplicada (marcada con `// fix: [resiliencia UI]`): se toma un
  snapshot inmutable del estado previo, se aplica el movimiento sin mutar el estado
  anterior y, si el `PUT` no responde 2xx, se restaura la columna de origen con
  `setStages(previousStages)`.
- El test de error 500 ahora valida un comportamiento real y pasa en verde.

---

## Prompt 3 — Stack tecnológico: ¿JS o TS?

**Herramienta:** Claude Code (Opus 4.8)

**Prompt completo:**

```
Evalúa si esta implementación debería ser en JS en lugar de TS para mantener el
stack técnico que el proyecto tenía inicialmente.
```

**Resultado obtenido:**

- **Conclusión: se mantiene TypeScript.** El proyecto **ya incluye TypeScript en su
  stack** (`typescript` en dependencias, `tsconfig.json`, ficheros `index.tsx`,
  `Positions.tsx`, `react-app-env.d.ts`), por lo que escribir los tests en TS es
  **coherente con el stack existente**, no una desviación.
- Además, el propio enunciado del ejercicio exige **TypeScript estricto (sin `any`)**
  y nombra los entregables con extensión `.ts` (`PositionPage.ts`,
  `position.fixtures.ts`, `position.spec.ts`, `playwright.config.ts`).
- Playwright transpila los tests con su propio esbuild (no requiere tooling extra);
  los `.ts` de `tests/e2e` quedan **fuera de `src`**, por lo que CRA no los compila
  y no hay conflicto con el build del frontend. Los componentes de la app siguen en
  `.js`, sin cambios de stack.
