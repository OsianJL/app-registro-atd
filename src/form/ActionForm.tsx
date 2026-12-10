import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { ConfirmationDetails } from '../components/ui/ConfirmDialog';
import { useToasts } from '../components/ui/ToastProvider';
import { catalogs, placeholder } from '../domain/catalogs.ts';
import { getActionField } from '../domain/model.ts';
import type { ActionField, Agent } from '../domain/model.ts';
import { validateProcedure } from '../domain/validation.ts';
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
const clearConfirmation: ConfirmationDetails = {
  title: 'Limpiar formulario',
  message: 'Se borrarán los datos introducidos, incluidos los trámites añadidos. Podrás empezar una nueva actuación.',
  confirmLabel: 'Limpiar formulario',
  variant: 'danger',
};

function controlId(field: ActionField) {
  return `actuacion-${field}`;
}

function errorMessage(field: ActionField, error: FormErrors[ActionField]) {
  if (!error) {
    return undefined;
  }

  const { kind, maxLength } = getActionField(field);

  if (error === 'tooLong' && maxLength !== undefined) {
    return kind === 'text-list'
      ? `Usa un máximo de ${maxLength} caracteres en cada trámite.`
      : `Usa un máximo de ${maxLength} caracteres.`;
  }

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

function CharacterCounter({ id, used, limit }: { id: string; used: number; limit: number }) {
  return <p className="form-counter" id={id}>{used} / {limit} caracteres</p>;
}

type ProcedureListProps = {
  width: FieldWidth;
  entries: readonly string[];
  entry: string;
  pending: boolean;
  error: FormErrors['procedures'];
  onEntryChange: (entry: string) => void;
  onChange: (entries: readonly string[]) => void;
};

function ProcedureList({ width, entries, entry, pending, error, onEntryChange, onChange }: ProcedureListProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [entryProblem, setEntryProblem] = useState<ReturnType<typeof validateProcedure>>();
  const id = controlId('procedures');
  const { header, label, maxLength } = getActionField('procedures');
  const message = pending
    ? 'Valida el trámite escrito o borra el texto antes de guardar la actuación.'
    : entryProblem === 'invalid' ? 'Introduce un trámite.' : errorMessage('procedures', entryProblem ?? error);
  const errorId = message ? `${id}-error` : undefined;
  const describedBy = [
    `${id}-help`,
    maxLength === undefined ? undefined : `${id}-count`,
    errorId,
  ].filter(Boolean).join(' ');

  function addProcedure() {
    const problem = validateProcedure(entry);
    setEntryProblem(problem);
    if (!problem) {
      onChange([...entries, entry.trim()]);
      onEntryChange('');
    }

    inputRef.current?.focus();
  }

  return (
    <div className={`form-field form-field--${width}`}>
      <label className="form-label" htmlFor={id}>{label ?? header}</label>
      <p className="procedure-help" id={`${id}-help`}>Incluye los trámites y valídalos uno a uno para crear la lista.</p>
      <div className="procedure-entry">
        <input
          ref={inputRef}
          id={id}
          className="form-input"
          type="text"
          maxLength={maxLength}
          value={entry}
          aria-invalid={Boolean(message) || undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            setEntryProblem(undefined);
            onEntryChange(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              addProcedure();
            }
          }}
        />
        <button type="button" className="form-button" onClick={addProcedure}>Validar</button>
      </div>
      {maxLength !== undefined && <CharacterCounter id={`${id}-count`} used={entry.length} limit={maxLength} />}
      {message && <p className="form-error" id={errorId} role="alert">{message}</p>}
      <p className="procedure-count" aria-live="polite">
        {entries.length === 1 ? '1 trámite incluido' : `${entries.length} trámites incluidos`}
      </p>
      {entries.length > 0 && (
        <ol className="procedure-list">
          {entries.map((procedure, index) => (
            <li className="procedure-item" key={`${index}-${procedure}`}>
              <span className="procedure-text">{procedure}</span>
              <button
                type="button"
                className="form-button form-button--remove"
                aria-label={`Eliminar trámite ${index + 1}`}
                onClick={() => {
                  onChange(entries.filter((_, position) => position !== index));
                  inputRef.current?.focus();
                }}
              >
                Eliminar
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

type ActionControlProps = {
  field: Exclude<ActionField, 'procedures'>;
  width: FieldWidth;
  draft: FormDraft;
  error: FormErrors[ActionField];
  onChange: (field: ActionField, value: FieldValue) => void;
};

function ActionControl({ field, width, draft, error, onChange }: ActionControlProps) {
  const definition = getActionField(field);
  const id = controlId(field);
  const labelId = `${id}-label`;
  const message = errorMessage(field, error);
  const errorId = message ? `${id}-error` : undefined;
  const limit = definition.maxLength;
  const countId = limit === undefined ? undefined : `${id}-count`;
  const required = isFormFieldRequired(field, draft);
  const label = (
    <>
      {definition.label ?? definition.header}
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

  if (definition.kind === 'single' && !definition.searchable
    && definition.catalog !== 'vulnerableGroup' && !definition.optional) {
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

  const describedBy = [countId, errorId].filter(Boolean).join(' ') || undefined;
  const controlProps = {
    id,
    className: 'form-input',
    value: inputValue,
    required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };

  let control;
  if (definition.kind === 'single') {
    const options = catalogs[definition.catalog];
    control = definition.searchable ? (
      <SearchableSelect
        id={id}
        labelId={labelId}
        options={options}
        value={inputValue}
        onChange={(value) => onChange(field, value)}
        required={required}
        invalid={Boolean(error)}
        describedBy={describedBy}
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
        maxLength={limit}
        rows={field === 'memo' ? 4 : 2}
        onChange={(event) => onChange(field, event.currentTarget.value)}
      />
    );
  } else if (definition.kind === 'number') {
    control = (
      <div className="form-input-unit">
        <input
          {...controlProps}
          type="text"
          inputMode="decimal"
          onChange={(event) => onChange(field, event.currentTarget.value)}
        />
        <span className="form-input-unit-label" aria-hidden="true">min.</span>
      </div>
    );
  } else {
    const readOnly = definition.kind === 'profile' || definition.kind === 'sequence';
    const displayValue = field === 'actionNumber'
      ? 'Pendiente de asignación'
      : field === 'operatingSystem' && draft.primaryDevice === 'ninguno' ? 'Ninguno' : inputValue;
    control = (
      <input
        {...controlProps}
        type={definition.kind === 'date' ? 'date' : 'text'}
        readOnly={readOnly}
        tabIndex={readOnly ? -1 : undefined}
        disabled={field === 'operatingSystem' && !required}
        value={displayValue}
        maxLength={limit}
        onChange={readOnly ? undefined : (event) => onChange(field, event.currentTarget.value)}
      />
    );
  }

  return (
    <div className={fieldClass}>
      <label id={labelId} className="form-label" htmlFor={id}>{label}</label>
      {control}
      {countId && limit !== undefined && <CharacterCounter id={countId} used={inputValue.length} limit={limit} />}
      {errorText}
    </div>
  );
}

export function ActionForm({ profile }: { profile: Profile }) {
  const [draft, setDraft] = useState(() => createFormDraft(profile, new Date()));
  const [edited, setEdited] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [status, setStatus] = useState<'validated' | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [procedureEntry, setProcedureEntry] = useState('');
  const [procedurePending, setProcedurePending] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ field: ActionField } | null>(null);
  const [resetCount, setResetCount] = useState(0);
  const errors = showErrors ? validateFormDraft(draft) : {};
  const { notify } = useToasts();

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

  function changeProcedureEntry(entry: string) {
    setProcedureEntry(entry);
    setProcedurePending(false);
    setEdited(true);
    setStatus(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (procedureEntry.trim()) {
      setProcedurePending(true);
      setStatus(null);
      setFocusRequest({ field: 'procedures' });
      return;
    }

    const currentErrors = validateFormDraft(draft);
    const firstInvalid = sections.flatMap(({ fields }) => fields).find(([field]) => currentErrors[field]);

    setShowErrors(Boolean(firstInvalid));
    setStatus(firstInvalid ? null : 'validated');
    if (firstInvalid) {
      setFocusRequest({ field: firstInvalid[0] });
    }
  }

  function clear(focusDate: boolean) {
    setConfirmClear(false);
    setDraft(createFormDraft(profile, new Date()));
    setEdited(false);
    setShowErrors(false);
    setStatus(null);
    setProcedureEntry('');
    setProcedurePending(false);
    setResetCount((count) => count + 1);
    setFocusRequest(focusDate ? { field: 'date' } : null);
    notify({ variant: 'success', title: 'Formulario limpio' });
  }

  return (
    <form className="action-form" aria-label="Registro de una actuación" autoComplete="off" noValidate onSubmit={submit}>
      <p className="form-mode">
        <strong>Modo de prueba</strong>
        <span>
          {import.meta.env.MODE === 'demostracion'
            ? 'El perfil del agente es ficticio. No introduzcas datos reales de ciudadanos.'
            : 'El registro de actuaciones todavía no guarda datos. No introduzcas datos reales de ciudadanos.'}
        </span>
      </p>
      <p className="form-required-note">Los campos con <span className="form-required">*</span> son obligatorios.</p>

      {sections.map((section) => (
        <section className="form-section" key={section.id} aria-labelledby={section.id}>
          <h2 className="form-section-heading" id={section.id}>
            {section.number && <span className="form-section-number" aria-hidden="true">{section.number}</span>}
            {section.title}
          </h2>
          <div className="form-grid">
            {section.fields.map(([field, width]) => {
              const key = `${field}-${resetCount}`;
              if (!isFormFieldVisible(field, draft)) {
                return null;
              }
              if (field === 'procedures') {
                return (
                  <ProcedureList
                    key={key}
                    width={width}
                    entries={draft.procedures}
                    entry={procedureEntry}
                    pending={procedurePending}
                    error={errors.procedures}
                    onEntryChange={changeProcedureEntry}
                    onChange={(entries) => changeField(field, entries)}
                  />
                );
              }
              return (
                <ActionControl
                  key={key}
                  field={field}
                  width={width}
                  draft={draft}
                  error={errors[field]}
                  onChange={changeField}
                />
              );
            })}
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
        </div>
        <div className="form-actions">
          <button type="button" className="form-button" onClick={(event) => {
            if (edited) {
              event.currentTarget.focus();
              setConfirmClear(true);
            } else {
              clear(true);
            }
          }}>Limpiar formulario</button>
          <button type="submit" className="form-button form-button--primary">Guardar actuación</button>
        </div>
      </div>
      <ConfirmDialog
        details={confirmClear ? clearConfirmation : null}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => clear(false)}
      />
    </form>
  );
}
