import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { FeedbackIcon } from './FeedbackIcon';
import type { FeedbackVariant } from './FeedbackIcon';
import './feedback.css';

type Notification = { variant: FeedbackVariant; title: string; description?: string };
type Toast = Notification & { id: number };

const ToastContext = createContext<{ notify: (notification: Notification) => void } | null>(null);
const displayTime = 5000;
const exitTime = 160;

export function useToasts() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('Las notificaciones requieren ToastProvider.');
  return context;
}

function ToastCard({ toast, remove }: { toast: Toast; remove: (id: number) => void }) {
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const remaining = useRef(displayTime);
  const temporary = toast.variant === 'success' || toast.variant === 'info';

  useEffect(() => {
    if (!temporary || hovering || focused || leaving) return;

    const started = performance.now();
    const timeout = setTimeout(() => setLeaving(true), remaining.current);
    return () => {
      clearTimeout(timeout);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [temporary, hovering, focused, leaving]);

  useEffect(() => {
    if (!leaving) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timeout = setTimeout(() => remove(toast.id), reducedMotion ? 0 : exitTime);
    return () => clearTimeout(timeout);
  }, [leaving, remove, toast.id]);

  return (
    <li
      className="toast"
      data-variant={toast.variant}
      data-leaving={leaving || undefined}
      onPointerEnter={(event) => { if (event.pointerType !== 'touch') setHovering(true); }}
      onPointerLeave={() => setHovering(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    >
      <FeedbackIcon variant={toast.variant} />
      <div className="toast-content">
        <strong>{toast.title}</strong>
        {toast.description && <p>{toast.description}</p>}
      </div>
      <button
        type="button"
        className="toast-dismiss"
        aria-label={`Cerrar notificación: ${toast.title}`}
        disabled={leaving}
        onClick={() => setLeaving(true)}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </li>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const nextId = useRef(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [announcement, setAnnouncement] = useState<Toast | null>(null);

  const notify = useCallback((notification: Notification) => {
    const toast = { ...notification, id: ++nextId.current };
    setToasts((current) => [toast, ...current]);
    setAnnouncement(toast);
  }, []);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const urgent = announcement?.variant === 'error' || announcement?.variant === 'warning';
  const liveMessage = announcement && (
    <span key={announcement.id}>{announcement.title}{announcement.description && ` ${announcement.description}`}</span>
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="ui-visually-hidden" role="status" aria-atomic="true">{!urgent && liveMessage}</div>
      <div className="ui-visually-hidden" role="alert" aria-atomic="true">{urgent && liveMessage}</div>
      {toasts.length > 0 && (
        <ul className="toast-stack" aria-label="Notificaciones">
          {toasts.map((toast) => <ToastCard key={toast.id} toast={toast} remove={remove} />)}
        </ul>
      )}
    </ToastContext.Provider>
  );
}
