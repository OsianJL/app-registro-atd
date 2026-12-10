import { getOffice, isAtdCode } from '../domain/agents.ts';
import type { AgentStatus, AtdCode, OfficeId, ProfileChanges } from '../domain/agents.ts';

export type DemoRole = 'agent' | 'admin';

export interface DemoProfile {
  id: string;
  name: string;
  atdCode: AtdCode;
  officeId: OfficeId;
  employmentOffice: string;
  role: DemoRole;
  status: AgentStatus;
}

export const demoProfileIds = { agent: 'atd-demo', admin: 'admin-demo' } as const;

export function createDemoProfiles(): DemoProfile[] {
  return [
    { id: demoProfileIds.agent, name: 'Agente de muestra', atdCode: 'ATD-00', officeId: 'sce-arenales', employmentOffice: 'Arenales', role: 'agent', status: 'active' },
    { id: demoProfileIds.admin, name: 'Administración de muestra', atdCode: 'ATD-60', officeId: 'sce-galdar', employmentOffice: 'Gáldar', role: 'admin', status: 'active' },
    { id: 'perfil-demo-pendiente', name: 'Perfil de muestra 01', atdCode: 'ATD-01', officeId: 'sce-telde', employmentOffice: 'Telde', role: 'agent', status: 'pending' },
  ];
}

export function changeDemoProfile(profiles: DemoProfile[], id: string, changes: ProfileChanges) {
  const profile = profiles.find((entry) => entry.id === id);
  if (!profile || profile.role === 'admin') return { error: 'invalid' } as const;

  const atdCode = changes.atdCode ?? profile.atdCode;
  const office = getOffice(changes.officeId ?? profile.officeId);
  if (!isAtdCode(atdCode) || !office) return { error: 'invalid' } as const;
  if (profiles.some((entry) => entry.id !== id && entry.atdCode === atdCode)) {
    return { error: 'duplicate' } as const;
  }

  return {
    profiles: profiles.map((entry) => entry.id === id ? {
      ...entry, atdCode, officeId: office.id, employmentOffice: office.name, status: changes.status ?? entry.status,
    } : entry),
  } as const;
}
