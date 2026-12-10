import type { AgentStatus, OfficeId } from './agents.ts';
import type { OptionId, catalogs } from './catalogs.ts';

export interface Agent {
  id: string;
  email: string;
  emailVerifiedAt: string;
  atdCode: string;
  officeId: OfficeId | null;
  employmentOffice: string;
  role: 'agent' | 'admin';
  status: AgentStatus;
  createdAt: string;
}

type CatalogKey = keyof typeof catalogs;

type FieldDefinition = { header: string; label?: string; maxLength?: number; optional?: true } & (
  | { kind: 'profile' | 'sequence' | 'date' | 'text' | 'multiline' | 'number' | 'text-list' }
  | { kind: 'single'; catalog: CatalogKey; searchable?: true }
  | { kind: 'multiple'; catalog: CatalogKey }
);

// Declaration order is the official export order.
export const actionFields = {
  atdCode: { header: 'Código de ATD', kind: 'profile' },
  employmentOffice: { header: 'Oficina de Empleo', kind: 'profile' },
  actionNumber: { header: 'Registro de acción', kind: 'sequence' },
  date: { header: 'Fecha', kind: 'date' },
  ageGroup: { header: 'Grupo Etario', kind: 'single', catalog: 'ageGroup' },
  sex: { header: 'Sexo', kind: 'single', catalog: 'sex' },
  postalCode: { header: 'Código Postal', kind: 'text', maxLength: 5 },
  nationality: { header: 'Nacionalidad', kind: 'single', catalog: 'nationality', searchable: true },
  primaryLanguage: { header: 'Idioma principal', kind: 'single', catalog: 'primaryLanguage', searchable: true },
  vulnerableGroup: { header: 'Colectivo vulnerable', kind: 'single', catalog: 'vulnerableGroup' },
  vulnerabilityIndicators: { header: 'Indicadores de vulnerabilidad', kind: 'text', maxLength: 1000, optional: true },
  barriers: { header: 'Diversidad', label: 'Barrera funcional', kind: 'multiple', catalog: 'barriers' },
  procedures: { header: 'Trámite/s realizado/s', kind: 'text-list', maxLength: 150, optional: true },
  assistance: { header: 'Asistencia requerida', kind: 'single', catalog: 'assistance' },
  officeStaffHelp: { header: 'Ayuda de personal de oficina', kind: 'single', catalog: 'officeStaffHelp' },
  minutesSpent: { header: 'Tiempo empleado (min)', kind: 'number' },
  primaryDevice: { header: 'Dispositivo principal de uso', kind: 'single', catalog: 'primaryDevice' },
  operatingSystem: { header: 'Sistema Operativo', kind: 'text', maxLength: 100, optional: true },
  identificationMechanism: { header: 'Mecanismo de ID más utilizado', kind: 'single', catalog: 'identificationMechanism' },
  alternativeChannel: { header: 'Canal alternativo si no puede digitalmente', kind: 'text', maxLength: 250 },
  recurringUser: { header: 'Usuario recurrente', kind: 'single', catalog: 'recurringUser' },
  digitalBarrierReason: { header: '¿Por qué no ha realizado el trámite digitalmente?', kind: 'text', maxLength: 500 },
  memo: { header: 'Detalles de la actuación (Memo)', kind: 'multiline', maxLength: 2000 },
  outcome: { header: 'Resultado de la atención', kind: 'single', catalog: 'outcome', optional: true },
} as const satisfies Record<string, FieldDefinition>;

export type ActionField = keyof typeof actionFields;
export const actionFieldOrder = Object.keys(actionFields) as readonly ActionField[];

export function getActionField(field: ActionField): FieldDefinition {
  return actionFields[field];
}

type FieldValue<Definition extends FieldDefinition> =
  Definition extends { kind: 'single'; catalog: infer Catalog extends CatalogKey }
    ? OptionId<Catalog>
    : Definition extends { kind: 'multiple'; catalog: infer Catalog extends CatalogKey }
      ? readonly OptionId<Catalog>[]
      : Definition extends { kind: 'number' }
        ? number
        : string;

type ActionFields = {
  [Field in ActionField]: (typeof actionFields)[Field] extends { kind: 'text-list' }
    ? readonly string[]
    : FieldValue<(typeof actionFields)[Field]>
      | ((typeof actionFields)[Field] extends { optional: true } ? null : never);
};

export type Action = ActionFields & {
  id: string;
  agentId: string;
};

export function serializeProcedures(procedures: Action['procedures']): string {
  return JSON.stringify(procedures);
}

export function snapshotAgent(agent: Pick<Agent, 'id' | 'atdCode' | 'employmentOffice'>) {
  return {
    agentId: agent.id,
    atdCode: agent.atdCode,
    employmentOffice: agent.employmentOffice,
  };
}

export function getLocalActionDate(now: Date): string {
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}
