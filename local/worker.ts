import { AccessError } from '../worker/access';
import { createWorker } from '../worker/application';

const identities = new Map([
  ['agent', 'agente@example.test'],
  ['admin', 'admin@example.test'],
  ['other', 'otro@example.test'],
  ['concurrent', 'simultaneo@example.test'],
]);

export default createWorker(async (request) => {
  const host = new URL(request.url).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost' && host !== '[::1]') {
    throw new AccessError(401);
  }

  const email = identities.get(request.headers.get('X-ATD-Local-Actor') ?? 'agent');
  if (!email) throw new AccessError(401);
  return { email };
});
