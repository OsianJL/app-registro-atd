import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { getOffice, isAtdCode } from '../domain/agents';
import type { AgentStatus, ProfileChanges } from '../domain/agents';
import type { Agent } from '../domain/model';
import { ProfileFields, readProfileSelection } from './ProfileFields';
import { profileHeaders, profileMutationHeaders, sessionExpired } from './profileRequests';

const statusLabels: Record<AgentStatus, string> = {
  pending: 'Pendiente de aprobación',
  active: 'Activo',
  inactive: 'Inactivo',
};

const statusActions: Record<AgentStatus, { next: AgentStatus; label: string; confirmation: string }> = {
  pending: {
    next: 'active',
    label: 'Aprobar perfil',
    confirmation: '¿Aprobar este perfil y habilitar el acceso?',
  },
  active: {
    next: 'inactive',
    label: 'Desactivar perfil',
    confirmation: '¿Desactivar este perfil? Perderá el acceso hasta que vuelva a activarse.',
  },
  inactive: {
    next: 'active',
    label: 'Activar perfil',
    confirmation: '¿Activar este perfil y restablecer el acceso?',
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
  const [error, setError] = useState<'missing' | 'duplicate' | 'forbidden' | 'request' | null>(null);
  const busy = refreshing || saving;
  const changeCode = atdCode !== agent.atdCode;
  const changeOffice = officeId !== (agent.officeId ?? '');
  const action = statusActions[agent.status];

  const errorMessages = {
    missing: 'Selecciona un código de ATD y una oficina del catálogo.',
    duplicate: 'Ese código de ATD ya está asignado a otro perfil.',
    forbidden: 'Tu sesión ya no tiene permiso para gestionar perfiles.',
    request: 'No se pudo actualizar el perfil. Inténtalo de nuevo.',
  };

  async function update(changes: ProfileChanges, confirmation: string) {
    if (busy || !window.confirm(confirmation)) return;

    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/agents/${encodeURIComponent(agent.id)}`, {
        method: 'PATCH',
        redirect: 'manual',
        headers: profileMutationHeaders,
        body: JSON.stringify(changes),
      });

      if (sessionExpired(response)) {
        onExpired();
      } else if (response.status === 409) {
        setError('duplicate');
      } else if (response.status === 403) {
        setError('forbidden');
      } else if (response.ok) {
        document.getElementById(`perfil-${agent.id}`)?.focus();
        onUpdated();
      } else {
        setError('request');
      }
    } catch {
      setError('request');
    } finally {
      setSaving(false);
    }
  }

  function correctProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changeCode && !changeOffice) return;

    const profile = readProfileSelection(atdCode, officeId);
    if (!profile) {
      setError('missing');
      document.getElementById(`${id}-${isAtdCode(atdCode) ? 'office' : 'code'}`)?.focus();
      return;
    }

    const changes: ProfileChanges = {};
    if (changeCode) changes.atdCode = profile.atdCode;
    if (changeOffice) changes.officeId = profile.officeId;
    void update(changes, '¿Guardar la corrección? Las actuaciones ya registradas conservarán sus datos.');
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
          onClick={() => void update({ status: action.next }, action.confirmation)}
        >
          {action.label}
        </button>
      </div>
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
  const [updated, setUpdated] = useState(false);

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

  function onUpdated() {
    setUpdated(true);
    refresh();
  }

  return (
    <section className="account-management" aria-label="Perfiles de agentes" aria-busy={refreshing}>
      <div className="account-feedback" role="status">
        {refreshing ? 'Consultando perfiles…' : (updated && !error ? 'Perfil actualizado.' : '')}
      </div>
      {error && (
        <div className="form-section account-error">
          <p className="form-error" role="alert">{error}</p>
          <button type="button" className="form-button" onClick={refresh}>Reintentar</button>
        </div>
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
              onUpdated={onUpdated}
              onExpired={onExpired}
            />
          )}
        </details>
      ))}
    </section>
  );
}
