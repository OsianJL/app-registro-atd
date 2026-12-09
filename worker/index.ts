export default {
  fetch(request: Request): Response {
    const { pathname } = new URL(request.url);

    if (pathname !== '/api/health') {
      return Response.json({ error: 'Ruta no encontrada' }, { status: 404 });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return Response.json(
        { error: 'Método no permitido' },
        { status: 405, headers: { Allow: 'GET, HEAD' } },
      );
    }

    const headers = { 'Cache-Control': 'no-store' };

    if (request.method === 'HEAD') {
      return new Response(null, {
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    return Response.json({ status: 'ok' }, { headers });
  },
};
