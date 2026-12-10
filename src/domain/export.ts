import { catalogs } from './catalogs.ts';
import { actionFieldOrder, actionFields } from './model.ts';
import type { Action } from './model.ts';
import { requiresVulnerabilityIndicators } from './validation.ts';

export const officialHeaders: readonly string[] = actionFieldOrder.map(
  (field) => actionFields[field].header,
);
type OfficialCell = string | number;

function getExportValue(catalog: keyof typeof catalogs, id: string): string {
  const option = catalogs[catalog].find((entry) => entry.id === id);

  if (!option) {
    throw new TypeError('Opción de catálogo no válida para la exportación');
  }

  return option.exportValue;
}

export function toOfficialRow(action: Action): readonly OfficialCell[] {
  return actionFieldOrder.map((field) => {
    if (field === 'barriers') {
      return catalogs.barriers
        .filter(({ id }) => action.barriers.includes(id))
        .map(({ exportValue }) => exportValue)
        .join(', ') || 'ninguna';
    }

    if (field === 'procedures') {
      return action.procedures.join('\n');
    }

    if (field === 'vulnerabilityIndicators'
      && !requiresVulnerabilityIndicators(action.vulnerableGroup, action.barriers)) {
      return '';
    }

    const value = action[field];
    const definition = actionFields[field];

    if (definition.kind === 'single' && typeof value === 'string' && value !== '') {
      return getExportValue(definition.catalog, value);
    }

    return value ?? '';
  });
}

// Text cells are escaped before quoting, so delimiters cannot introduce a formula cell.
function csvCell(value: OfficialCell): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError('Tiempo empleado no válido para la exportación');
    }
    return String(value).replace('.', ',');
  }

  const unsafe = /^[\p{Z}\p{Cf}]*[=+\-@＝＋－＠\p{Cc}]/u.test(value);
  const text = unsafe ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export function toOfficialCsv(actions: readonly Action[]): string {
  const rows = [officialHeaders, ...actions.map(toOfficialRow)];
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
