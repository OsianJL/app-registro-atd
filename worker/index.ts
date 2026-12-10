import { verifyAccessIdentity } from './access';
import { createWorker } from './application';
import type { WorkerEnv } from './application';

const protectedWorker = createWorker(verifyAccessIdentity);

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const { pathname } = new URL(request.url);

    // Keep every API request on the original authenticated path.
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return protectedWorker.fetch(request, env);
    }

    if (request.method === 'GET' || request.method === 'HEAD') {
      return env.ASSETS.fetch(request);
    }

    return Promise.resolve(new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } }));
  },
};
