import type { ReactNode } from 'react';
import { FeedbackIcon } from './FeedbackIcon';
import type { FeedbackVariant } from './FeedbackIcon';
import './feedback.css';

type Props = {
  variant?: FeedbackVariant;
  title?: string;
  children?: ReactNode;
  actions?: ReactNode;
  id?: string;
  className?: string;
};

export function InlineNotice({ variant = 'info', title, children, actions, id, className }: Props) {
  return (
    <div className={['ui-notice', className].filter(Boolean).join(' ')} data-variant={variant} id={id}>
      <FeedbackIcon variant={variant} />
      <div className="ui-notice-content">
        <div role={variant === 'error' ? 'alert' : 'status'}>
          {title && <h2 className="ui-notice-title">{title}</h2>}
          {children && <div>{children}</div>}
        </div>
        {actions && <div className="ui-notice-actions">{actions}</div>}
      </div>
    </div>
  );
}
