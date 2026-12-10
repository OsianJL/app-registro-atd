import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { ConfirmationDetails } from '../components/ui/ConfirmDialog';
import { InlineNotice } from '../components/ui/InlineNotice';
import { useToasts } from '../components/ui/ToastProvider';
import { getOffice, isAtdCode } from '../domain/agents';
import type { AgentStatus, ProfileChanges } from '../domain/agents';
import type { Agent } from '../domain/model';
import { ProfileConfirmationContext, ProfileFields, readProfileSelection } from './ProfileFields';
import { profileHeaders, profileMutationHeaders, sessionExpired } from './profileRequests';

const statusLabels: Record<AgentStatus, string> = {
  pending: 'Pendiente de aprobación',
  active: 'Activo',
  inactive: 'Inactivo',
};

const statusActions: Record<AgentStatus, { next: AgentStatus; label: string; message: string; success: string }> = {
  pending: {
    next: 'active',
    label: 'Aprobar perfil',
    message: 'El agente podrá acceder al registro con este perfil.',
    success: 'Perfil aprobado correctamente',
  },
  active: {
    next: 'inactive',
    label: 'Desactivar perfil',
    message: 'El agente perderá el acceso al registro hasta que vuelva a activarse su perfil.',
    success: 'Perfil desactivado correctamente',
  },
  inactive: {
    next: 'active',
    label: 'Reactivar perfil',
    message: 'El agente recuperará el acceso al registro con este perfil.',
    success: 'Perfil reactivado correctamente',
  },
};

type AgentEditorProps = {
  agent: Agent;
  refreshing: boolean;
  onUpdated: () => void;
  onExpired: () => void;
};

function AgentEditor({ agent, refreshing, onUpdated, onExpired }: AgentEditorProps) {
  const id = useId();
  const [atdCode, setAtdCode] = useState(isAtdCode(agent.atdCode) ? agent.atdCode : '');
  const [officeId, setOfficeId] = useState(agent.officeId ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'missing' | 'duplicate' | 'forbidden' | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    details: ConfirmationDetails;
    changes: ProfileChanges;
    success: string;
  } | null>(null);
  const inFlight = useRef(false);
  const { notify } = useToasts();
  const busy = refreshing || saving;
  const changeCode = atdCode !== agent.atdCode;
  const changeOffice = officeId !== (agent.officeId ?? '');
  const action = statusActions[agent.status];

  const errorMessages = {
    missing: 'Selecciona un código de ATD y una oficina del catálogo.',
    duplicate: 'Ese código de ATD ya está asignado a otro perfil.',
    forbidden: 'Tu sesión ya no tiene permiso para gestionar perfiles.',
  };
  const requestError = 'No se pudo actualizar el perfil. Inténtalo de nuevo.';

  async function update() {
    if (inFlight.current || refreshing || !confirmation) return;

    inFlight.current = true;
    setSaving(true);
    setError(null);
    setDialogError(null);
    try {
      const response = await fetch(`/api/admin/agents/${encodeURIComponent(agent.id)}`, {
        method: 'PATCH',
        redirect: 'manual',
        headers: profileMutationHeaders,
        body: JSON.stringify(confirmation.changes),
      });

      if (sessionExpired(response)) {
        onExpired();
      } else if (response.status === 409) {
        setConfirmation(null);
        setError('duplicate');
      } else if (response.status === 403) {
        setConfirmation(null);
        setError('forbidden');
      } else if (response.ok) {
        setConfirmation(null);
        notify({ variant: 'success', title: confirmation.success });
        onUpdated();
      } else {
        setDialogError(requestError);
      }
    } catch {
      setDialogError(requestError);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function correctProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || confirmation || (!changeCode && !changeOffice)) return;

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
    setDialogError(null);
    setConfirmation({
      changes,
      success: 'Cambios guardados correctamente',
      details: {
        title: 'Guardar corrección',
        message: 'Se aplicarán estos datos a las futuras actuaciones. Las actuaciones ya registradas conservarán sus datos.',
        context: <ProfileConfirmationContext email={agent.email} atdCode={profile.atdCode} office={getOffice(profile.officeId)?.name ?? ''} />,
        confirmLabel: 'Guardar corrección',
        busyLabel: 'Guardando corrección…',
        variant: 'warning',
      },
    });
  }

  return (
    <form className="account-editor" onSubmit={correctProfile} noValidate aria-busy={busy}>
      <p className="account-help">Las correcciones se aplican a futuras actuaciones.</p>
      <ProfileFields
        id={id}
        atdCode={atdCode}
        officeId={officeId}
        disabled={busy}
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
        <button type="submit" className="form-button" disabled={busy || (!changeCode && !changeOffice)}>
          Guardar corrección
        </button>
        <button
          type="button"
          className={`form-button ${action.next === 'inactive' ? 'form-button--remove' : 'form-button--primary'}`}
          disabled={busy}
          onClick={(event) => {
            event.currentTarget.focus();
            setDialogError(null);
            setConfirmation({
              changes: { status: action.next },
              success: action.success,
              details: {
                title: action.label,
                message: action.message,
                context: <ProfileConfirmationContext email={agent.email} atdCode={agent.atdCode} office={agent.employmentOffice} />,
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
        busy={saving}
        error={dialogError}
        fallbackFocusId={`perfil-${agent.id}`}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => void update()}
      />
    </form>
  );
}

type AdminProfilesProps = {
  profile: Agent;
  onExpired: () => void;
};

export function AdminProfiles({ profile, onExpired }: AdminProfilesProps) {
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch('/api/admin/agents', {
          cache: 'no-store',
          redirect: 'manual',
          headers: profileHeaders,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (sessionExpired(response)) {
          onExpired();
        } else if (response.status === 403) {
          setAgents(null);
          setError('No tienes permiso para gestionar perfiles.');
        } else if (response.ok) {
          const result = await response.json() as { agents: Agent[] };
          if (!controller.signal.aborted) {
            setAgents(result.agents);
            setError('');
          }
        } else {
          setError('No se pudieron consultar los perfiles.');
        }
      } catch {
        if (!controller.signal.aborted) setError('No se pudieron consultar los perfiles.');
      } finally {
        if (!controller.signal.aborted) setRefreshing(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [onExpired, revision]);

  function refresh() {
    setError('');
    setRefreshing(true);
    setRevision((value) => value + 1);
  }

  return (
    <section className="account-management" aria-label="Perfiles de agentes" aria-busy={refreshing}>
      <div className="account-feedback" role="status">
        {refreshing && 'Consultando perfiles…'}
      </div>
      {error && (
        <InlineNotice variant="error" actions={<button type="button" className="form-button" onClick={refresh}>Reintentar</button>}>
          {error}
        </InlineNotice>
      )}
      {agents?.length === 0 && <p className="form-section account-help">Todavía no hay perfiles registrados.</p>}
      {agents?.map((agent) => (
        <details className="account-agent" key={agent.id}>
          <summary className="account-agent-summary" id={`perfil-${agent.id}`}>
            <span className="account-agent-identity">
              <strong>{agent.email}</strong>
              <span className={`account-status account-status--${agent.status}`}>{statusLabels[agent.status]}</span>
              <span className="account-agent-details">
                <span>{agent.atdCode} · {agent.employmentOffice}</span>
                <span>{agent.role === 'admin' ? 'Administrador' : 'Agente'}</span>
              </span>
            </span>
          </summary>
          {agent.id === profile.id ? (
            <p className="account-help account-self">Este es tu perfil. Otro administrador puede corregirlo.</p>
          ) : (
            <AgentEditor
              key={`${agent.atdCode}:${agent.officeId ?? ''}`}
              agent={agent}
              refreshing={refreshing}
              onUpdated={refresh}
              onExpired={onExpired}
            />
          )}
        </details>
      ))}
    </section>
  );
}
