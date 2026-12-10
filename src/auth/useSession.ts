import { useCallback, useEffect, useState } from 'react';
import type { SessionResponse } from '../domain/agents';

type SessionState = { status: 'loading' | 'expired' | 'denied' | 'error' }
  | { status: 'authenticated'; session: SessionResponse };

async function fetchSession(signal: AbortSignal): Promise<SessionState> {
  try {
    const response = await fetch('/api/session', {
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'manual',
      signal,
    });

    if (response.status === 401 || response.type === 'opaqueredirect') {
      return { status: 'expired' };
    }
    if (response.status === 403) return { status: 'denied' };
    if (!response.ok) return { status: 'error' };

    const session: SessionResponse = await response.json();
    if (typeof session?.email !== 'string' || typeof session.profile !== 'object') {
      return { status: 'error' };
    }
    return { status: 'authenticated', session };
  } catch {
    return { status: 'error' };
  }
}

export function useSession() {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void fetchSession(controller.signal).then((session) => {
      if (!controller.signal.aborted) setState(session);
    });
    return () => controller.abort();
  }, [attempt]);

  function refresh() {
    setState({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  }

  const expire = useCallback(() => {
    setState({ status: 'expired' });
  }, []);

  return { state, refresh, expire };
}
