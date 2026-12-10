export type FeedbackVariant = 'success' | 'info' | 'warning' | 'error';

const symbols = {
  success: <path d="m8 12 2.5 2.5L16 9" />,
  info: <path d="M12 11v5m0-8h.01" />,
  warning: <path d="M12 8.5v4m0 3h.01" />,
  error: <path d="m9 9 6 6m0-6-6 6" />,
};

export function FeedbackIcon({ variant }: { variant: FeedbackVariant }) {
  return (
    <svg
      className="ui-feedback-icon"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {variant === 'warning' ? <path d="M10.5 4.7a1.7 1.7 0 0 1 3 0L21 18a1.7 1.7 0 0 1-1.5 2.5h-15A1.7 1.7 0 0 1 3 18Z" /> : <circle cx="12" cy="12" r="9" />}
      {symbols[variant]}
    </svg>
  );
}
