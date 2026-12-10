import { actionFieldOrder, actionFields, getLocalActionDate, snapshotAgent } from '../domain/model.ts';
import type { ActionField, Agent } from '../domain/model.ts';
import {
  isActionFieldRequired,
  requiresVulnerabilityIndicators,
  validateAction,
} from '../domain/validation.ts';
import type { ActionDraft, ValidationErrors } from '../domain/validation.ts';

export type FormProfile = Pick<Agent, 'id' | 'atdCode' | 'employmentOffice'>;
export type FormDraft = Record<Exclude<ActionField, 'barriers' | 'procedures'>, string> & {
  barriers: readonly string[];
  procedures: readonly string[];
};

export function createFormDraft(profile: FormProfile, now: Date): FormDraft {
  const values = Object.fromEntries(actionFieldOrder.map((field) => [field, ''])) as
    Record<ActionField, string>;
  const { atdCode, employmentOffice } = snapshotAgent(profile);

  return {
    ...values,
    atdCode,
    employmentOffice,
    barriers: [],
    procedures: [],
    date: getLocalActionDate(now),
  };
}

export function isFormFieldVisible(field: ActionField, draft: FormDraft): boolean {
  return field !== 'vulnerabilityIndicators'
    || requiresVulnerabilityIndicators(draft.vulnerableGroup, draft.barriers);
}

export function isFormFieldRequired(field: ActionField, draft: FormDraft): boolean {
  if (field === 'actionNumber' || field === 'barriers'
    || (field === 'operatingSystem' && draft.primaryDevice === '')) {
    return false;
  }

  return isActionFieldRequired(field, draft);
}

export function updateFormDraft<Field extends ActionField>(
  draft: FormDraft,
  field: Field,
  value: FormDraft[Field],
): FormDraft {
  const { kind } = actionFields[field];

  if (kind === 'profile' || kind === 'sequence') {
    return draft;
  }

  const next = { ...draft, [field]: value };

  if (!isFormFieldVisible('vulnerabilityIndicators', next)) {
    next.vulnerabilityIndicators = '';
  }
  if (!isFormFieldRequired('operatingSystem', next)) {
    next.operatingSystem = '';
  }

  return next;
}

function readMinutes(raw: string): number | string | null {
  const value = raw.trim();

  if (value === '') {
    return null;
  }

  const decimal = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;
  return decimal.test(value) ? Number(value.replace(',', '.')) : value;
}

export function normalizeFormDraft(draft: FormDraft): ActionDraft {
  const normalized: ActionDraft = { ...draft, minutesSpent: readMinutes(draft.minutesSpent) };
  delete normalized.actionNumber;

  for (const field of actionFieldOrder) {
    if ('optional' in actionFields[field] && normalized[field] === '') {
      normalized[field] = null;
    }
  }

  if (!isFormFieldVisible('vulnerabilityIndicators', draft)) {
    normalized.vulnerabilityIndicators = null;
  }
  if (!isFormFieldRequired('operatingSystem', draft)) {
    normalized.operatingSystem = null;
  }

  return normalized;
}

export function validateFormDraft(draft: FormDraft): ValidationErrors {
  const errors = validateAction(normalizeFormDraft(draft));

  // The number is assigned when persistence is introduced. Ask for the device
  // before requesting its operating system.
  delete errors.actionNumber;
  if (!isFormFieldRequired('operatingSystem', draft)) {
    delete errors.operatingSystem;
  }

  return errors;
}
