import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { ConfirmationDetails } from '../components/ui/ConfirmDialog';
import { useToasts } from '../components/ui/ToastProvider';
import { getOffice, isAtdCode } from '../domain/agents';
import type { ProfileInput } from '../domain/agents';
import { ProfileConfirmationContext, ProfileFields, readProfileSelection } from './ProfileFields';
import { profileMutationHeaders, sessionExpired } from './profileRequests';

type RegistrationPanelProps = {
  email: string;
  onRegistered: () => void;
  onExpired: () => void;
};

type Feedback = 'missing' | 'duplicate';

const messages: Record<Feedback, string> = {
  missing: 'Selecciona un código de ATD y una oficina del catálogo.',
  duplicate: 'El código de ATD ya está asignado. Selecciona otro.',
};
const requestError = 'No se pudo registrar el perfil. Inténtalo de nuevo.';

export function RegistrationPanel({ email, onRegistered, onExpired }: RegistrationPanelProps) {
  const id = useId();
  const [atdCode, setAtdCode] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ details: ConfirmationDetails; profile: ProfileInput } | null>(null);
  const inFlight = useRef(false);
  const { notify } = useToasts();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || confirmation) return;

    const profile = readProfileSelection(atdCode, officeId);
    if (!profile) {
      setFeedback('missing');
      document.getElementById(`${id}-${isAtdCode(atdCode) ? 'office' : 'code'}`)?.focus();
      return;
    }

    (event.nativeEvent as SubmitEvent).submitter?.focus();
    setDialogError(null);
    setFeedback(null);
    setConfirmation({
      profile,
      details: {
        title: 'Registrar perfil',
        message: 'El perfil quedará pendiente de aprobación. Podrás acceder al registro cuando un administrador lo apruebe.',
        context: <ProfileConfirmationContext email={email} atdCode={profile.atdCode} office={getOffice(profile.officeId)?.name ?? ''} />,
        confirmLabel: 'Registrar perfil',
        busyLabel: 'Registrando perfil…',
      },
    });
  }

  async function register() {
    if (inFlight.current || !confirmation) return;
    inFlight.current = true;
    setSaving(true);
    setDialogError(null);
    try {
      const response = await fetch('/api/profile', {
        method: 'POST',
        redirect: 'manual',
        headers: profileMutationHeaders,
        body: JSON.stringify(confirmation.profile),
      });

      if (sessionExpired(response)) {
        onExpired();
      } else if (response.status === 409) {
        const conflict: { code?: string } | null = await response.json().catch(() => null);
        setConfirmation(null);
        if (conflict?.code === 'profile-exists') {
          onRegistered();
        } else {
          setFeedback('duplicate');
        }
      } else if (response.ok) {
        setConfirmation(null);
        notify({ variant: 'success', title: 'Perfil registrado correctamente' });
        onRegistered();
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
      <ConfirmDialog
        details={confirmation?.details ?? null}
        busy={saving}
        error={dialogError}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => void register()}
      />
    </form>
  );
}
