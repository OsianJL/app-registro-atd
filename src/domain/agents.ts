import type { Agent } from './model.ts';

export const atdCodes = [
  'ATD-00', 'ATD-01', 'ATD-02', 'ATD-03', 'ATD-04', 'ATD-05', 'ATD-06', 'ATD-07', 'ATD-08', 'ATD-09',
  'ATD-10', 'ATD-11', 'ATD-12', 'ATD-13', 'ATD-14', 'ATD-15', 'ATD-16', 'ATD-17', 'ATD-18', 'ATD-19',
  'ATD-20', 'ATD-21', 'ATD-22', 'ATD-23', 'ATD-24', 'ATD-25', 'ATD-26', 'ATD-27', 'ATD-28', 'ATD-29',
  'ATD-30', 'ATD-31', 'ATD-32', 'ATD-33', 'ATD-34', 'ATD-35', 'ATD-36', 'ATD-37', 'ATD-38', 'ATD-39',
  'ATD-40', 'ATD-41', 'ATD-42', 'ATD-43', 'ATD-44', 'ATD-45', 'ATD-46', 'ATD-47', 'ATD-48', 'ATD-49',
  'ATD-50', 'ATD-51', 'ATD-52', 'ATD-53', 'ATD-54', 'ATD-55', 'ATD-56', 'ATD-57', 'ATD-58', 'ATD-59',
  'ATD-60',
] as const;

export const offices = [
  { id: 'sce-arenales', name: 'Arenales' },
  { id: 'sce-arucas', name: 'Arucas' },
  { id: 'sce-ciudad-alta', name: 'Ciudad Alta' },
  { id: 'sce-galdar', name: 'Gáldar' },
  { id: 'sce-ingenio', name: 'Ingenio' },
  { id: 'sce-maspalomas', name: 'Maspalomas' },
  { id: 'sce-primero-de-mayo', name: 'Primero de Mayo' },
  { id: 'sce-puerto', name: 'Puerto' },
  { id: 'sce-telde', name: 'Telde' },
  { id: 'sce-vecindario', name: 'Vecindario' },
  { id: 'sce-puerto-del-rosario', name: 'Puerto del Rosario' },
  { id: 'sce-gran-tarajal', name: 'Gran Tarajal' },
  { id: 'sce-arrecife', name: 'Arrecife' },
  { id: 'sce-tegueste', name: 'Tegueste' },
  { id: 'sce-tome-cano', name: 'Tomé Cano' },
  { id: 'sce-tacoronte', name: 'Tacoronte' },
  { id: 'sce-puerto-de-la-cruz', name: 'Puerto de la Cruz' },
  { id: 'sce-los-cristianos', name: 'Los Cristianos' },
  { id: 'sce-la-orotava', name: 'La Orotava' },
  { id: 'sce-la-laguna', name: 'La Laguna' },
  { id: 'sce-islas-canarias', name: 'Islas Canarias' },
  { id: 'sce-icod-de-los-vinos', name: 'Icod de los Vinos' },
  { id: 'sce-guimar', name: 'Güímar' },
  { id: 'sce-guia-de-isora', name: 'Guía de Isora' },
  { id: 'sce-granadilla-de-abona', name: 'Granadilla de Abona' },
  { id: 'sce-barranco-grande', name: 'Barranco Grande' },
  { id: 'sce-santa-cruz-de-la-palma', name: 'Santa Cruz de La Palma' },
  { id: 'sce-los-llanos', name: 'Los Llanos' },
  { id: 'sce-san-sebastian-de-la-gomera', name: 'San Sebastián de La Gomera' },
  { id: 'sce-valverde', name: 'Valverde' },
] as const;

export type AtdCode = (typeof atdCodes)[number];
export type Office = (typeof offices)[number];
export type OfficeId = Office['id'];
export type AgentStatus = 'pending' | 'active' | 'inactive';

const codeSet: ReadonlySet<string> = new Set(atdCodes);

export function isAtdCode(value: unknown): value is AtdCode {
  return typeof value === 'string' && codeSet.has(value);
}

export function getOffice(value: unknown): Office | undefined {
  return offices.find((office) => office.id === value);
}

export interface ProfileInput {
  atdCode: AtdCode;
  officeId: OfficeId;
}

export type ProfileChanges = Partial<ProfileInput & { status: AgentStatus }>;

export interface SessionResponse {
  email: string;
  profile: Agent | null;
}
