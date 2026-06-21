/**
 * Fixtures de DATOS para los tests E2E de la interfaz `position`.
 *
 * Responsabilidad única: datos de prueba y formas de respuesta del backend.
 * El mocking de red vive en `api.mock.ts` (separación de responsabilidades).
 *
 * Los valores provienen del seed real del backend (backend/prisma/seed.ts):
 *  - position 1 → "Senior Full-Stack Engineer" (interviewFlow1).
 *  - Etapas: Initial Screening (id 1), Technical Interview (id 2), Manager Interview (id 3).
 *  - Carlos García: candidateId 3, applicationId 4, etapa "Initial Screening".
 *  - John Doe (id 1) y Jane Smith (id 2) en "Technical Interview".
 *
 * Como los tests son herméticos (se sirven por page.route), estos IDs son
 * deterministas y no dependen de un backend ni de una base de datos viva.
 */

export interface Stage {
  id: number;
  title: string;
}

/** Body real del PUT /candidates/:id (contrato del backend). */
export interface UpdateCandidateBody {
  applicationId: number;
  currentInterviewStep: number;
}

export const POSITION = {
  id: 1,
  name: 'Senior Full-Stack Engineer',
} as const;

export const STAGES = {
  initialScreening: { id: 1, title: 'Initial Screening' },
  technical: { id: 2, title: 'Technical Interview' },
  manager: { id: 3, title: 'Manager Interview' },
} as const satisfies Record<string, Stage>;

export const TOTAL_STAGES = Object.keys(STAGES).length;

/** Candidato conocido usado para validar carga y movimiento entre fases. */
export const CANDIDATE = {
  id: 3,
  applicationId: 4,
  name: 'Carlos García',
  fromStage: STAGES.initialScreening,
  toStage: STAGES.technical,
} as const;

/** Respuesta de GET /positions/:id/interviewFlow (forma exacta del backend). */
export const interviewFlowResponse = {
  interviewFlow: {
    positionName: POSITION.name,
    interviewFlow: {
      id: 1,
      description: 'Standard development interview process',
      interviewSteps: [
        { id: 1, interviewFlowId: 1, interviewTypeId: 1, name: 'Initial Screening', orderIndex: 1 },
        { id: 2, interviewFlowId: 1, interviewTypeId: 2, name: 'Technical Interview', orderIndex: 2 },
        { id: 3, interviewFlowId: 1, interviewTypeId: 3, name: 'Manager Interview', orderIndex: 3 },
      ],
    },
  },
};

/** Respuesta de GET /positions/:id/candidates (forma exacta del backend). */
export const candidatesResponse = [
  { fullName: 'Carlos García', currentInterviewStep: 'Initial Screening', candidateId: 3, applicationId: 4, averageScore: 4 },
  { fullName: 'John Doe', currentInterviewStep: 'Technical Interview', candidateId: 1, applicationId: 1, averageScore: 5 },
  { fullName: 'Jane Smith', currentInterviewStep: 'Technical Interview', candidateId: 2, applicationId: 3, averageScore: 4 },
];

/**
 * Stub completo de GET /candidates/:id (panel de detalle).
 * No se usa en los escenarios actuales, pero evita que el componente
 * CandidateDetails reviente si un test futuro abre el panel.
 */
export const candidateDetailResponse = {
  id: CANDIDATE.id,
  firstName: 'Carlos',
  lastName: 'García',
  email: 'carlos.garcia@example.com',
  phone: '1122334455',
  address: '789 Pine St',
  educations: [
    {
      id: 1,
      institution: 'Instituto Tecnológico',
      title: 'Ingeniería en Sistemas Computacionales',
      startDate: '2017-01-01',
      endDate: '2021-12-01',
    },
  ],
  workExperiences: [
    {
      id: 1,
      company: 'Innovaciones Tech',
      position: 'Ingeniero de Software',
      description: 'Desarrollo y mantenimiento de aplicaciones de software',
      startDate: '2022-01-01',
      endDate: '2023-01-01',
    },
  ],
  resumes: [{ id: 1, filePath: '/resumes/carlos_garcia.pdf', fileType: 'application/pdf' }],
  applications: [
    {
      id: CANDIDATE.applicationId,
      position: { title: POSITION.name },
      applicationDate: '2024-01-01',
      interviews: [],
    },
  ],
};
