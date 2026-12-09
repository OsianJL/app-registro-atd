import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { catalogs, placeholder } from '../domain/catalogs.ts';
import { actionFields } from '../domain/model.ts';
import type { ActionField, Agent } from '../domain/model.ts';
import { SearchableSelect } from './SearchableSelect';
import {
  createFormDraft,
  isFormFieldRequired,
  isFormFieldVisible,
  updateFormDraft,
  validateFormDraft,
} from './draft.ts';
import type { FormDraft } from './draft.ts';
import './form.css';

type FieldWidth = 'third' | 'half' | 'full';

type FormSection = {
  id: string;
  title: string;
  number?: string;
  fields: readonly (readonly [ActionField, FieldWidth])[];
};

const sections: readonly FormSection[] = [
  {
    id: 'identificacion',
    title: 'Identificación',
    fields: [
      ['atdCode', 'half'],
      ['employmentOffice', 'half'],
      ['actionNumber', 'half'],
      ['date', 'half'],
    ],
  },
  {
    id: 'perfil-ciudadano',
    number: '01',
    title: 'Perfil ciudadano',
    fields: [
      ['ageGroup', 'half'],
      ['sex', 'half'],
      ['postalCode', 'third'],
      ['nationality', 'third'],
      ['primaryLanguage', 'third'],
    ],
  },
  {
    id: 'vulnerabilidad',
    number: '02',
    title: 'Vulnerabilidad y diversidad',
    fields: [
      ['vulnerableGroup', 'half'],
      ['vulnerabilityIndicators', 'half'],
      ['barriers', 'full'],
    ],
  },
  {
    id: 'atencion',
    number: '03',
    title: 'Atención realizada',
    fields: [
      ['procedures', 'full'],
      ['assistance', 'full'],
      ['officeStaffHelp', 'half'],
      ['minutesSpent', 'half'],
    ],
  },
  {
    id: 'contexto-digital',
    number: '04',
    title: 'Contexto digital',
    fields: [
      ['primaryDevice', 'full'],
      ['operatingSystem', 'half'],
      ['identificationMechanism', 'half'],
      ['alternativeChannel', 'half'],
      ['recurringUser', 'half'],
      ['digitalBarrierReason', 'full'],
    ],
  },
  {
    id: 'detalles-resultado',
    number: '05',
    title: 'Detalles y resultado',
    fields: [
      ['memo', 'full'],
      ['outcome', 'half'],
    ],
  },
];

type FormErrors = ReturnType<typeof validateFormDraft>;
type Profile = Pick<Agent, 'id' | 'atdCode' | 'employmentOffice'>;
type FieldValue = string | readonly string[];

const successMessage = 'Formulario validado correctamente. Modo de prueba: los datos no se han guardado.';

function controlId(field: ActionField) {
  return `actuacion-${field}`;
}

function errorMessage(field: ActionField, error: FormErrors[ActionField]) {
  if (!error) {
    return undefined;
  }

  const { kind } = actionFields[field];

  if (error === 'required') {
    if (kind === 'single') return 'Selecciona una opción.';
    if (kind === 'date') return 'Introduce la fecha de la actuación.';
    if (kind === 'number') return 'Introduce el tiempo empleado en minutos.';
    return 'Completa este campo.';
  }

  if (kind === 'number') return 'Introduce un número, por ejemplo, 7,5.';
  if (kind === 'date') return 'Introduce una fecha válida.';
  if (kind === 'single' || kind === 'multiple') return 'Selecciona una opción del catálogo.';
  return 'Revisa el valor introducido.';
}

type ActionControlProps = {
  field: ActionField;
  width: FieldWidth;
  draft: FormDraft;
  error: FormErrors[ActionField];
  onChange: (field: ActionField, value: FieldValue) => void;
};

function ActionControl({ field, width, draft, error, onChange }: ActionControlProps) {
  const definition = actionFields[field];
  const id = controlId(field);
  const labelId = `${id}-label`;
  const message = errorMessage(field, error);
  const errorId = message ? `${id}-error` : undefined;
  const required = isFormFieldRequired(field, draft);
  const label = (
    <>
      {definition.header}
      {required && <span className="form-required" aria-hidden="true"> *</span>}
    </>
  );
  const fieldClass = `form-field form-field--${width}`;
  const errorText = message && <p className="form-error" id={errorId}>{message}</p>;

  if (definition.kind === 'multiple') {
    return (
      <fieldset className={fieldClass} aria-describedby={errorId} aria-invalid={error ? true : undefined}>
        <legend className="form-label">{label}</legend>
        <div className="form-choices">
          {catalogs[definition.catalog].map((option, index) => (
            <label className="form-choice" key={option.id}>
              <input
                id={index === 0 ? id : undefined}
                name={field}
                type="checkbox"
                value={option.id}
                checked={draft.barriers.includes(option.id)}
                aria-describedby={errorId}
                aria-invalid={error ? true : undefined}
                onChange={(event) => {
                  const value = event.currentTarget.checked
                    ? [...draft.barriers, option.id]
                    : draft.barriers.filter((barrier) => barrier !== option.id);
                  onChange(field, value);
                }}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {errorText}
      </fieldset>
    );
  }

  const inputValue = field === 'barriers' ? '' : draft[field];

  if (definition.kind === 'single' && !('searchable' in definition)
    && definition.catalog !== 'vulnerableGroup' && !('optional' in definition)) {
    return (
      <fieldset className={fieldClass} aria-describedby={errorId} aria-invalid={error ? true : undefined}>
        <legend className="form-label">{label}</legend>
        <div className={`form-choices${field === 'assistance' ? ' form-choices--long-labels' : ''}`}>
          {catalogs[definition.catalog].map((option, index) => (
            <label className="form-choice" key={option.id}>
              <input
                id={index === 0 ? id : undefined}
                name={field}
                type="radio"
                value={option.id}
                checked={inputValue === option.id}
                required={required}
                aria-describedby={errorId}
                aria-invalid={error ? true : undefined}
                onChange={() => onChange(field, option.id)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {errorText}
      </fieldset>
    );
  }

  const controlProps = {
    id,
    className: 'form-input',
    value: inputValue,
    required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': errorId,
  };

  let control;
  if (definition.kind === 'single') {
    const options = catalogs[definition.catalog];
    control = 'searchable' in definition ? (
      <SearchableSelect
        id={id}
        labelId={labelId}
        options={options}
        value={inputValue}
        onChange={(value) => onChange(field, value)}
        required={required}
        invalid={Boolean(error)}
        describedBy={errorId}
      />
    ) : (
      <select {...controlProps} onChange={(event) => onChange(field, event.currentTarget.value)}>
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    );
  } else if (definition.kind === 'multiline' || field === 'vulnerabilityIndicators' || field === 'digitalBarrierReason') {
    control = (
      <textarea
        {...controlProps}
        rows={field === 'memo' ? 4 : 2}
        onChange={(event) => onChange(field, event.currentTarget.value)}
      />
    );
  } else {
    const readOnly = definition.kind === 'profile' || definition.kind === 'sequence';
    control = (
      <input
        {...controlProps}
        type={definition.kind === 'date' ? 'date' : 'text'}
        readOnly={readOnly}
        tabIndex={readOnly ? -1 : undefined}
        disabled={field === 'operatingSystem' && !required}
        value={definition.kind === 'sequence' ? 'Pendiente de asignación' : inputValue}
        inputMode={definition.kind === 'number' ? 'decimal' : undefined}
        onChange={readOnly ? undefined : (event) => onChange(field, event.currentTarget.value)}
      />
    );
  }

  return (
    <div className={fieldClass}>
      <label id={labelId} className="form-label" htmlFor={id}>{label}</label>
      {control}
      {errorText}
    </div>
  );
}

export function ActionForm({ profile }: { profile: Profile }) {
  const [draft, setDraft] = useState(() => createFormDraft(profile, new Date()));
  const [edited, setEdited] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [status, setStatus] = useState<'validated' | 'cleared' | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ field: ActionField } | null>(null);
  const [resetCount, setResetCount] = useState(0);
  const errors = showErrors ? validateFormDraft(draft) : {};

  useEffect(() => {
    if (focusRequest) {
      document.getElementById(controlId(focusRequest.field))?.focus();
    }
  }, [focusRequest]);

  function changeField(field: ActionField, value: FieldValue) {
    setDraft((current) => updateFormDraft(current, field, value));
    setEdited(true);
    setStatus(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentErrors = validateFormDraft(draft);
    const firstInvalid = sections.flatMap(({ fields }) => fields).find(([field]) => currentErrors[field]);

    setShowErrors(Boolean(firstInvalid));
    setStatus(firstInvalid ? null : 'validated');
    if (firstInvalid) {
      setFocusRequest({ field: firstInvalid[0] });
    }
  }

  function clear() {
    if (edited && !window.confirm('¿Quieres limpiar el formulario? Se borrarán los datos introducidos.')) {
      return;
    }

    setDraft(createFormDraft(profile, new Date()));
    setEdited(false);
    setShowErrors(false);
    setStatus('cleared');
    setResetCount((count) => count + 1);
    setFocusRequest({ field: 'date' });
  }

  return (
    <form className="action-form" aria-label="Registro de una actuación" autoComplete="off" noValidate onSubmit={submit}>
      <p className="form-mode">
        <strong>Modo de prueba</strong>
        <span>El perfil del agente es ficticio. No introduzcas datos reales de ciudadanos.</span>
      </p>
      <p className="form-required-note">Los campos con <span className="form-required">*</span> son obligatorios.</p>

      {sections.map((section) => (
        <section className="form-section" key={section.id} aria-labelledby={section.id}>
          <h2 className="form-section-heading" id={section.id}>
            {section.number && <span className="form-section-number" aria-hidden="true">{section.number}</span>}
            {section.title}
          </h2>
          <div className="form-grid">
            {section.fields.map(([field, width]) => (
              field === 'vulnerabilityIndicators' && !isFormFieldVisible(field, draft) ? null : (
                <ActionControl
                  key={`${field}-${resetCount}`}
                  field={field}
                  width={width}
                  draft={draft}
                  error={errors[field]}
                  onChange={changeField}
                />
              )
            ))}
          </div>
        </section>
      ))}

      <div className="form-footer">
        <div
          className={status ? 'form-status form-status--visible' : 'form-status'}
          role="status"
          aria-atomic="true"
        >
          {status === 'validated' && successMessage}
          {status === 'cleared' && 'Formulario limpio.'}
        </div>
        <div className="form-actions">
          <button type="button" className="form-button" onClick={clear}>Limpiar formulario</button>
          <button type="submit" className="form-button form-button--primary">Guardar actuación</button>
        </div>
      </div>
    </form>
  );
}
