import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { FeedbackIcon } from './FeedbackIcon';
import { InlineNotice } from './InlineNotice';
import './confirm-dialog.css';

export type ConfirmationDetails = {
  title: string;
  message: string;
  context?: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  variant?: 'normal' | 'warning' | 'danger';
};

type Props = {
  details: ConfirmationDetails | null;
  busy?: boolean;
  error?: string | null;
  fallbackFocusId?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

function restoreFocus(trigger: HTMLElement | null, fallbackFocusId?: string) {
  if (!trigger) return;
  if (trigger.isConnected && !trigger.matches(':disabled')) {
    trigger.focus({ preventScroll: true });
    return;
  }

  requestAnimationFrame(() => {
    if (!document.querySelector('dialog:modal')) {
      const target = (fallbackFocusId && document.getElementById(fallbackFocusId)) || document.getElementById('contenido');
      target?.focus({ preventScroll: true });
    }
  });
}

export function ConfirmDialog({ details, busy = false, error, fallbackFocusId, onCancel, onConfirm }: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [lastDetails, setLastDetails] = useState(details);

  if (details && details !== lastDetails) setLastDetails(details);
  const content = details ?? lastDetails;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!details) {
      if (dialog.open) {
        dialog.close();
        restoreFocus(opener.current, fallbackFocusId);
        opener.current = null;
      }
    } else if (!dialog.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      cancelRef.current?.focus();
    }
  }, [details, fallbackFocusId]);

  useLayoutEffect(() => {
    if (!details) return;
    if (busy) {
      headingRef.current?.focus();
    } else if (error) {
      cancelRef.current?.focus();
    }
  }, [busy, details, error]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) {
        dialog.close();
        restoreFocus(opener.current, fallbackFocusId);
        opener.current = null;
      }
    };
  }, [fallbackFocusId]);

  const variant = content?.variant ?? 'normal';
  const busyLabel = content?.busyLabel ?? 'Procesando…';

  return (
    <dialog
      className="confirm-dialog"
      data-variant={variant}
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      {content && (
        <div className="confirm-dialog-content">
          <div className="confirm-dialog-header">
            <FeedbackIcon variant={variant === 'danger' ? 'error' : variant === 'warning' ? 'warning' : 'info'} />
            <h2 id={titleId} ref={headingRef} tabIndex={-1}>{content.title}</h2>
          </div>
          <p id={descriptionId} className="confirm-dialog-message">{content.message}</p>
          {content.context && <div className="confirm-dialog-context">{content.context}</div>}
          {error && <InlineNotice variant="error">{error}</InlineNotice>}
          <div className="ui-visually-hidden" role="status">{busy && busyLabel}</div>
          <div className="confirm-dialog-actions">
            <button type="button" className="form-button" ref={cancelRef} disabled={busy} onClick={onCancel}>Cancelar</button>
            <button type="button" className="form-button form-button--primary confirm-dialog-confirm" disabled={busy} onClick={onConfirm}>
              {busy ? busyLabel : content.confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
