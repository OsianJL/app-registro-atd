import { catalogs } from './catalogs.ts';
import { actionFieldOrder, actionFields, getActionField } from './model.ts';
import type { ActionField } from './model.ts';

type CatalogKey = keyof typeof catalogs;
export type ActionDraft = Partial<Record<ActionField, unknown>>;
type ValidationError = 'required' | 'invalid' | 'tooLong';
export type ValidationErrors = Partial<Record<ActionField, ValidationError>>;

function isOption(catalog: CatalogKey, value: unknown): boolean {
  return catalogs[catalog].some(({ id }) => id === value);
}

function isDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isActionNumber(value: unknown): boolean {
  return typeof value === 'string' && /^REG-(?!0000$)(?:\d{4}|[1-9]\d{4,})$/.test(value);
}

function areDistinctOptions(catalog: CatalogKey, value: unknown): boolean {
  if (!Array.isArray(value)) {
    return false;
  }

  const selected = new Set(value);
  return selected.size === value.length && [...selected].every((id) => isOption(catalog, id));
}

export function requiresVulnerabilityIndicators(group: unknown, barriers: unknown): boolean {
  return (group !== 'no' && isOption('vulnerableGroup', group))
    || (Array.isArray(barriers) && barriers.some((value) => isOption('barriers', value)));
}

export function isActionFieldRequired(field: ActionField, draft: ActionDraft): boolean {
  switch (field) {
    case 'vulnerabilityIndicators':
      return requiresVulnerabilityIndicators(draft.vulnerableGroup, draft.barriers);
    case 'operatingSystem':
      return draft.primaryDevice !== 'ninguno';
    default:
      return !('optional' in actionFields[field]);
  }
}

function exceedsMaxLength(field: ActionField, value: string): boolean {
  const { maxLength } = getActionField(field);
  return maxLength !== undefined && value.length > maxLength;
}

export function validateProcedure(value: unknown): 'invalid' | 'tooLong' | undefined {
  if (typeof value !== 'string' || value.trim() === '') {
    return 'invalid';
  }

  return exceedsMaxLength('procedures', value) ? 'tooLong' : undefined;
}

function validateProcedures(value: unknown): 'invalid' | 'tooLong' | undefined {
  if (!Array.isArray(value)) {
    return 'invalid';
  }

  for (const procedure of value) {
    const error = validateProcedure(procedure);
    if (error) {
      return error;
    }
  }

  return undefined;
}

function isValid(field: ActionField, value: unknown): boolean {
  const definition = getActionField(field);

  switch (definition.kind) {
    case 'single':
      return isOption(definition.catalog, value);
    case 'multiple':
      return areDistinctOptions(definition.catalog, value);
    case 'date':
      return isDate(value);
    case 'sequence':
      return isActionNumber(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    default:
      return typeof value === 'string';
  }
}

export function validateAction(draft: ActionDraft): ValidationErrors {
  const errors: ValidationErrors = {};

  for (const field of actionFieldOrder) {
    const value = draft[field];

    if (field === 'procedures') {
      const error = value === undefined ? undefined : validateProcedures(value);
      if (error) {
        errors[field] = error;
      }
      continue;
    }

    if (field === 'barriers' && value === undefined) {
      continue;
    }

    if (field !== 'barriers' && (value === undefined || value === null || value === '')) {
      if (isActionFieldRequired(field, draft)) {
        errors[field] = 'required';
      }
    } else if (!isValid(field, value)) {
      errors[field] = 'invalid';
    } else if (typeof value === 'string' && exceedsMaxLength(field, value)) {
      errors[field] = 'tooLong';
    }
  }

  return errors;
}
