import assert from 'node:assert/strict';
import test from 'node:test';
import { actionFields } from '../src/domain/model.ts';
import { validateAction } from '../src/domain/validation.ts';
import {
  createFormDraft,
  isFormFieldRequired,
  isFormFieldVisible,
  normalizeFormDraft,
  updateFormDraft,
  validateFormDraft,
} from '../src/form/draft.ts';

const profile = {
  id: 'agente-ficticio',
  atdCode: 'ATD-FICTICIO',
  employmentOffice: 'Oficina de pruebas',
};
const today = new Date(2026, 1, 3, 7, 0);

function completeDraft() {
  return {
    ...createFormDraft(profile, today),
    ageGroup: '18-29',
    sex: 'no-indica',
    postalCode: '00041',
    nationality: 'espanola',
    primaryLanguage: 'espanol',
    vulnerableGroup: 'no',
    assistance: 'ninguna',
    officeStaffHelp: 'no',
    minutesSpent: '12,5',
    primaryDevice: 'ninguno',
    identificationMechanism: 'ninguno',
    alternativeChannel: 'Canal de prueba',
    recurringUser: 'no',
    digitalBarrierReason: 'Motivo de prueba',
    memo: 'Detalle ficticio',
  };
}

test('el borrador toma el perfil y la fecha local sin preseleccionar respuestas', () => {
  const draft = createFormDraft(profile, today);
  assert.equal(draft.atdCode, profile.atdCode);
  assert.equal(draft.employmentOffice, profile.employmentOffice);
  assert.equal(draft.date, '2026-02-03');
  assert.equal(updateFormDraft(draft, 'date', '2026-02-04').date, '2026-02-04');
  assert.equal(draft.actionNumber, '');
  assert.deepEqual(draft.barriers, []);
  assert.deepEqual(draft.procedures, []);
  for (const [field, { kind }] of Object.entries(actionFields)) {
    if (kind === 'single') {
      assert.equal(draft[field], '', field);
    }
  }
});

test('la validación provisional admite el número pendiente y mantiene las reglas oficiales', () => {
  const draft = completeDraft();
  assert.deepEqual(validateFormDraft(draft), {});
  assert.deepEqual(validateAction(normalizeFormDraft(draft)), { actionNumber: 'required' });

  const errors = validateFormDraft(createFormDraft(profile, today));
  assert.equal(errors.ageGroup, 'required');
  assert.equal(errors.postalCode, 'required');
  assert.equal(errors.primaryDevice, 'required');
  assert.equal(errors.memo, 'required');
  assert.equal(errors.operatingSystem, undefined);
  assert.equal(errors.actionNumber, undefined);
  assert.equal(errors.procedures, undefined);
  assert.equal(errors.outcome, undefined);
});

test('la normalización conserva el código postal y representa vacíos opcionales y barreras', () => {
  const normalized = normalizeFormDraft(completeDraft());
  assert.equal(normalized.postalCode, '00041');
  assert.deepEqual(normalized.procedures, []);
  assert.equal(normalized.outcome, null);
  assert.equal(normalized.vulnerabilityIndicators, null);
  assert.equal(normalized.operatingSystem, null);
  assert.deepEqual(normalized.barriers, []);
});

test('los minutos admiten coma o punto decimal, conservan cero y rechazan texto ambiguo', () => {
  const draft = completeDraft();
  for (const [input, expected] of [['12,5', 12.5], ['12.5', 12.5], [' 0 ', 0], ['1500,25', 1500.25]]) {
    const updated = updateFormDraft(draft, 'minutesSpent', input);
    assert.equal(normalizeFormDraft(updated).minutesSpent, expected, input);
    assert.deepEqual(validateFormDraft(updated), {});
  }

  for (const input of ['12 minutos', '1,2.0', 'NaN']) {
    assert.equal(validateFormDraft(updateFormDraft(draft, 'minutesSpent', input)).minutesSpent, 'invalid', input);
  }
  assert.equal(validateFormDraft(updateFormDraft(draft, 'minutesSpent', '')).minutesSpent, 'required');
});

test('el borrador conserva los trámites validados en orden, sin truncarlos', () => {
  const draft = completeDraft();
  const procedures = ['Primer trámite de prueba', 'Segundo trámite de prueba'];
  const withProcedures = updateFormDraft(draft, 'procedures', procedures);

  assert.deepEqual(draft.procedures, []);
  assert.deepEqual(normalizeFormDraft(withProcedures).procedures, procedures);
  assert.deepEqual(validateFormDraft(withProcedures), {});
  const maxLength = actionFields.procedures.maxLength;
  const oversized = 'a'.repeat(maxLength + 1);
  const invalid = updateFormDraft(draft, 'procedures', [oversized]);
  assert.deepEqual(normalizeFormDraft(invalid).procedures, [oversized]);
  assert.equal(validateFormDraft(invalid).procedures, 'tooLong');
  assert.deepEqual(normalizeFormDraft(updateFormDraft(withProcedures, 'procedures', [])).procedures, []);
});

test('los indicadores se mantienen mientras se apliquen y se limpian al quitar la última condición', () => {
  const draft = completeDraft();
  assert.equal(isFormFieldVisible('vulnerabilityIndicators', draft), false);
  assert.equal(isFormFieldRequired('vulnerabilityIndicators', draft), false);

  const groupDraft = updateFormDraft(draft, 'vulnerableGroup', 'extranjeria');
  assert.equal(isFormFieldVisible('vulnerabilityIndicators', groupDraft), true);
  assert.equal(isFormFieldRequired('vulnerabilityIndicators', groupDraft), true);
  assert.deepEqual(validateFormDraft(groupDraft), { vulnerabilityIndicators: 'required' });

  const barriers = ['auditiva', 'visual'];
  const barrierDraft = updateFormDraft(groupDraft, 'barriers', barriers);
  const withIndicators = updateFormDraft(barrierDraft, 'vulnerabilityIndicators', 'Texto ficticio');
  const withoutGroup = updateFormDraft(withIndicators, 'vulnerableGroup', 'no');
  assert.equal(withoutGroup.vulnerabilityIndicators, 'Texto ficticio');
  assert.deepEqual(validateFormDraft(withoutGroup), {});
  assert.deepEqual(normalizeFormDraft(withoutGroup).barriers, barriers);

  const withoutBarriers = updateFormDraft(withoutGroup, 'barriers', []);
  assert.equal(withoutBarriers.vulnerabilityIndicators, '');
  assert.equal(isFormFieldVisible('vulnerabilityIndicators', withoutBarriers), false);
  assert.equal(normalizeFormDraft(withoutBarriers).vulnerabilityIndicators, null);
  const clearedGroup = updateFormDraft(
    updateFormDraft(groupDraft, 'vulnerabilityIndicators', 'Texto ficticio'),
    'vulnerableGroup',
    'no',
  );
  assert.equal(clearedGroup.vulnerabilityIndicators, '');
  assert.equal(normalizeFormDraft({ ...draft, vulnerabilityIndicators: 'Texto residual' }).vulnerabilityIndicators, null);
});

test('Ninguno exime el sistema operativo y elimina cualquier valor anterior', () => {
  const draft = updateFormDraft(completeDraft(), 'primaryDevice', 'movil');
  assert.equal(isFormFieldRequired('operatingSystem', draft), true);
  assert.deepEqual(validateFormDraft(draft), { operatingSystem: 'required' });

  const withSystem = updateFormDraft(draft, 'operatingSystem', 'Sistema ficticio');
  assert.deepEqual(validateFormDraft(withSystem), {});
  const noDevice = updateFormDraft(withSystem, 'primaryDevice', 'ninguno');
  assert.equal(isFormFieldRequired('operatingSystem', noDevice), false);
  assert.equal(noDevice.operatingSystem, '');
  assert.equal(normalizeFormDraft(noDevice).operatingSystem, null);
  assert.equal(normalizeFormDraft({ ...noDevice, operatingSystem: 'Texto residual' }).operatingSystem, null);
  assert.deepEqual(validateFormDraft(noDevice), {});
});
