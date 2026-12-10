import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { ConfirmationDetails } from '../components/ui/ConfirmDialog';
import { useToasts } from '../components/ui/ToastProvider';
import { getOffice, isAtdCode } from '../domain/agents';
import type { AgentStatus, ProfileChanges } from '../domain/agents';
import type { DemoProfile } from './profiles';
import { ProfileConfirmationContext, ProfileFields, readProfileSelection } from './ProfileFields';

const statusLabels: Record<AgentStatus, string> = {
  pending: 'Pendiente de aprobación',
  active: 'Activo',
  inactive: 'Inactivo',
};

const statusActions: Record<AgentStatus, { next: AgentStatus; label: string; message: string; success: string }> = {
  pending: {
    next: 'active',
    label: 'Aprobar perfil',
    message: 'El estado del agente de muestra pasará a Activo.',
    success: 'Perfil aprobado correctamente',
  },
  active: {
    next: 'inactive',
    label: 'Desactivar perfil',
    message: 'El estado del agente de muestra pasará a Inactivo.',
    success: 'Perfil desactivado correctamente',
  },
  inactive: {
    next: 'active',
    label: 'Reactivar perfil',
    message: 'El estado del agente de muestra volverá a Activo.',
    success: 'Perfil reactivado correctamente',
  },
};

type ChangeProfile = (id: string, changes: ProfileChanges) => 'duplicate' | 'invalid' | undefined;

function AgentEditor({ agent, onChange }: { agent: DemoProfile; onChange: ChangeProfile }) {
  const id = useId();
  const [atdCode, setAtdCode] = useState<string>(agent.atdCode);
  const [officeId, setOfficeId] = useState<string>(agent.officeId);
  const [error, setError] = useState<'missing' | 'duplicate' | 'invalid' | null>(null);
  const [confirmation, setConfirmation] = useState<{
    details: ConfirmationDetails;
    changes: ProfileChanges;
    success: string;
  } | null>(null);
  const { notify } = useToasts();
  const changeCode = atdCode !== agent.atdCode;
  const changeOffice = officeId !== agent.officeId;
  const action = statusActions[agent.status];

  const errorMessages = {
    missing: 'Selecciona un código de ATD y una oficina del catálogo.',
    duplicate: 'Ese código de ATD ya está asignado a otro perfil de muestra.',
    invalid: 'No se pudo actualizar el perfil de muestra.',
  };

  function update() {
    if (!confirmation) return;
    const problem = onChange(agent.id, confirmation.changes);
    setConfirmation(null);
    setError(problem ?? null);
    if (!problem) notify({ variant: 'success', title: confirmation.success });
  }

  function correctProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation || (!changeCode && !changeOffice)) return;

    const profile = readProfileSelection(atdCode, officeId);
    if (!profile) {
      setError('missing');
      document.getElementById(`${id}-${isAtdCode(atdCode) ? 'office' : 'code'}`)?.focus();
      return;
    }

    const changes: ProfileChanges = {};
    if (changeCode) changes.atdCode = profile.atdCode;
    if (changeOffice) changes.officeId = profile.officeId;
    (event.nativeEvent as SubmitEvent).submitter?.focus();
    setConfirmation({
      changes,
      success: 'Perfil de muestra actualizado',
      details: {
        title: 'Guardar corrección',
        message: 'La corrección se aplicará al perfil de muestra durante esta visita.',
        context: <ProfileConfirmationContext name={agent.name} atdCode={profile.atdCode} office={getOffice(profile.officeId)?.name ?? ''} />,
        confirmLabel: 'Guardar corrección',
        variant: 'warning',
      },
    });
  }

  return (
    <form className="account-editor" onSubmit={correctProfile} noValidate>
      <ProfileFields
        id={id}
        atdCode={atdCode}
        officeId={officeId}
        invalidCode={error === 'duplicate' || (error === 'missing' && !isAtdCode(atdCode))}
        invalidOffice={error === 'missing' && !getOffice(officeId)}
        describedBy={`${id}-feedback`}
        onAtdCodeChange={(value) => {
          setAtdCode(value);
          setError(null);
        }}
        onOfficeIdChange={(value) => {
          setOfficeId(value);
          if (error !== 'duplicate') setError(null);
        }}
      />
      {error && <p className="form-error" id={`${id}-feedback`} role="alert">{errorMessages[error]}</p>}
      <div className="form-actions">
        <button type="submit" className="form-button" disabled={!changeCode && !changeOffice}>
          Guardar corrección
        </button>
        <button
          type="button"
          className={`form-button ${action.next === 'inactive' ? 'form-button--remove' : 'form-button--primary'}`}
          onClick={(event) => {
            event.currentTarget.focus();
            setConfirmation({
              changes: { status: action.next },
              success: action.success,
              details: {
                title: action.label,
                message: action.message,
                context: <ProfileConfirmationContext name={agent.name} atdCode={agent.atdCode} office={agent.employmentOffice} />,
                confirmLabel: action.label,
                variant: action.next === 'inactive' ? 'danger' : 'normal',
              },
            });
          }}
        >
          {action.label}
        </button>
      </div>
      <ConfirmDialog
        details={confirmation?.details ?? null}
        fallbackFocusId={`perfil-${agent.id}`}
        onCancel={() => setConfirmation(null)}
        onConfirm={update}
      />
    </form>
  );
}

export function AdminProfiles({ profiles, onChange }: { profiles: DemoProfile[]; onChange: ChangeProfile }) {
  return (
    <section className="account-management" aria-label="Perfiles ficticios">
      <p className="account-help">Los cambios se descartan al cambiar de perfil o recargar la página.</p>
      {profiles.map((agent) => (
        <details className="account-agent" key={agent.id}>
          <summary className="account-agent-summary" id={`perfil-${agent.id}`}>
            <span className="account-agent-identity">
              <strong>{agent.name}</strong>
              <span className={`account-status account-status--${agent.status}`}>{statusLabels[agent.status]}</span>
              <span className="account-agent-details">
                <span>{agent.atdCode} · {agent.employmentOffice}</span>
                <span>{agent.role === 'admin' ? 'Administrador' : 'Agente'}</span>
              </span>
            </span>
          </summary>
          {agent.role === 'admin' ? (
            <p className="account-help account-self">Es el perfil de administración de esta demostración.</p>
          ) : (
            <AgentEditor
              key={`${agent.atdCode}:${agent.officeId ?? ''}`}
              agent={agent}
              onChange={onChange}
            />
          )}
        </details>
      ))}
    </section>
  );
}
