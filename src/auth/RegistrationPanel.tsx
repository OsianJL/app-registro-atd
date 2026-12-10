import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { getOffice, isAtdCode } from '../domain/agents';
import { ProfileFields, readProfileSelection } from './ProfileFields';
import { profileMutationHeaders, sessionExpired } from './profileRequests';

type RegistrationPanelProps = {
  email: string;
  onRegistered: () => void;
  onExpired: () => void;
};

type Feedback = 'missing' | 'duplicate' | 'request';

const messages: Record<Feedback, string> = {
  missing: 'Selecciona un código de ATD y una oficina del catálogo.',
  duplicate: 'El código de ATD ya está asignado. Selecciona otro.',
  request: 'No se pudo registrar el perfil. Inténtalo de nuevo.',
};

export function RegistrationPanel({ email, onRegistered, onExpired }: RegistrationPanelProps) {
  const id = useId();
  const [atdCode, setAtdCode] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const profile = readProfileSelection(atdCode, officeId);
    if (!profile) {
      setFeedback('missing');
      document.getElementById(`${id}-${isAtdCode(atdCode) ? 'office' : 'code'}`)?.focus();
      return;
    }

    const office = getOffice(profile.officeId)?.name;
    if (!window.confirm(`¿Registrar el perfil con el código ${profile.atdCode} y la oficina ${office}? Quedará pendiente de aprobación.`)) {
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/profile', {
        method: 'POST',
        redirect: 'manual',
        headers: profileMutationHeaders,
        body: JSON.stringify(profile),
      });

      if (sessionExpired(response)) {
        onExpired();
      } else if (response.status === 409) {
        const conflict: { code?: string } | null = await response.json().catch(() => null);
        if (conflict?.code === 'profile-exists') {
          onRegistered();
        } else {
          setFeedback('duplicate');
        }
      } else if (response.ok) {
        onRegistered();
      } else {
        setFeedback('request');
      }
    } catch {
      setFeedback('request');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="form-section account-registration"
      onSubmit={submit}
      noValidate
      aria-busy={saving}
      aria-label="Completar perfil"
    >
      <p className="account-help">Completa tu perfil para solicitar la aprobación de un administrador.</p>
      <div className="form-field">
        <label className="form-label" htmlFor={`${id}-email`}>Correo electrónico verificado</label>
        <input id={`${id}-email`} className="form-input" type="email" value={email} readOnly />
      </div>
      <ProfileFields
        id={id}
        atdCode={atdCode}
        officeId={officeId}
        disabled={saving}
        invalidCode={feedback === 'duplicate' || (feedback === 'missing' && !isAtdCode(atdCode))}
        invalidOffice={feedback === 'missing' && !getOffice(officeId)}
        describedBy={`${id}-feedback`}
        onAtdCodeChange={(value) => {
          setAtdCode(value);
          setFeedback(null);
        }}
        onOfficeIdChange={(value) => {
          setOfficeId(value);
          if (feedback !== 'duplicate') setFeedback(null);
        }}
      />
      {feedback && <p className="form-error" id={`${id}-feedback`} role="alert">{messages[feedback]}</p>}
      <div className="form-actions">
        <button type="submit" className="form-button form-button--primary" disabled={saving}>
          {saving ? 'Registrando perfil…' : 'Registrar perfil'}
        </button>
      </div>
    </form>
  );
}
