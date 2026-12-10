import { getOffice, isAtdCode } from '../src/domain/agents';
import type { ProfileChanges, ProfileInput, SessionResponse } from '../src/domain/agents';
import { AccessError } from './access';
import { getProfile, listProfiles, registerProfile, updateProfile } from './profiles';

export interface WorkerEnv {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ASSETS: Fetcher;
  DB?: D1Database;
}

type Authenticate = (request: Request, env: WorkerEnv) => Promise<{ email: string }>;

function json(data: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Cache-Control', 'no-store');
  return Response.json(data, { status, headers });
}

function problem(status: number, error: string, code?: string): Response {
  return json(code ? { error, code } : { error }, status);
}

function methodNotAllowed(allow: string): Response {
  return json({ error: 'Método no permitido' }, 405, { Allow: allow });
}

async function readJson(request: Request): Promise<Record<string, unknown> | Response> {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return problem(403, 'La solicitud debe proceder de esta aplicación.');
  }

  const mediaType = request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    return problem(415, 'Se requiere una solicitud JSON.');
  }

  try {
    const body: unknown = await request.json();
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
  } catch {
    // Invalid request bodies carry no diagnostic details in the response.
  }
  return problem(400, 'La solicitud JSON no es válida.');
}

function parseRegistration(body: Record<string, unknown>): ProfileInput | null {
  const { atdCode, officeId } = body;
  const office = getOffice(officeId);
  if (Object.keys(body).length !== 2 || !isAtdCode(atdCode) || !office) {
    return null;
  }
  return { atdCode, officeId: office.id };
}

function parseChanges(body: Record<string, unknown>): ProfileChanges | null {
  const changes: ProfileChanges = {};

  for (const [field, value] of Object.entries(body)) {
    switch (field) {
      case 'atdCode':
        if (!isAtdCode(value)) return null;
        changes.atdCode = value;
        break;
      case 'officeId': {
        const office = getOffice(value);
        if (!office) return null;
        changes.officeId = office.id;
        break;
      }
      case 'status':
        if (value !== 'active' && value !== 'inactive' && value !== 'pending') return null;
        changes.status = value;
        break;
      default:
        return null;
    }
  }

  return Object.keys(changes).length > 0 ? changes : null;
}

function health(request: Request): Response {
  if (request.method === 'HEAD') {
    return new Response(null, {
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' },
    });
  }
  if (request.method !== 'GET') return methodNotAllowed('GET, HEAD');
  return json({ status: 'ok' });
}

async function register(request: Request, db: D1Database, email: string): Promise<Response> {
  const body = await readJson(request);
  if (body instanceof Response) return body;

  const input = parseRegistration(body);
  if (!input) return problem(400, 'Selecciona un código ATD y una oficina válidos.');

  const result = await registerProfile(db, email, input);
  if (result === 'profile-exists') return problem(409, 'El perfil ya está registrado.', result);
  if (result === 'code-in-use') return problem(409, 'El código ATD ya está asignado.', result);

  return json({ status: 'pending' }, 201);
}

async function manageProfiles(
  request: Request,
  db: D1Database,
  email: string,
  targetId: string | null,
): Promise<Response> {
  const operator = await getProfile(db, email);
  if (operator?.status !== 'active' || operator.role !== 'admin') {
    return problem(403, 'Solo un administrador activo puede gestionar perfiles.');
  }

  if (targetId === null) {
    return json({ agents: await listProfiles(db) });
  }
  if (operator.id === targetId) {
    return problem(403, 'No puedes modificar tu propio perfil.');
  }

  const body = await readJson(request);
  if (body instanceof Response) return body;
  const changes = parseChanges(body);
  if (!changes) return problem(400, 'Los cambios del perfil no son válidos.');

  const result = await updateProfile(db, operator.id, targetId, changes);
  if (result === 'not-found') return problem(404, 'El perfil no existe.');
  if (result === 'code-in-use') return problem(409, 'El código ATD ya está asignado.', result);
  if (result === 'forbidden') return problem(403, 'Ya no tienes acceso a la gestión de perfiles.');
  return json({ ok: true });
}

export function createWorker(authenticate: Authenticate) {
  return {
    async fetch(request: Request, env: WorkerEnv): Promise<Response> {
      try {
        const { email } = await authenticate(request, env);
        const { pathname } = new URL(request.url);
        if (pathname === '/api/health') return health(request);

        if (pathname !== '/api' && !pathname.startsWith('/api/')) {
          if (request.method !== 'GET' && request.method !== 'HEAD') return methodNotAllowed('GET, HEAD');
          return await env.ASSETS.fetch(request);
        }

        const target = /^\/api\/admin\/agents\/([\w-]{1,64})$/.exec(pathname);
        const method = target ? 'PATCH' : pathname === '/api/profile' ? 'POST' : 'GET';
        if (!target && !['/api/session', '/api/profile', '/api/admin/agents'].includes(pathname)) {
          return problem(404, 'Ruta no encontrada');
        }
        if (request.method !== method) return methodNotAllowed(method);
        if (!env.DB) return problem(503, 'El servicio de perfiles no está configurado.');

        if (pathname === '/api/session') {
          const session: SessionResponse = { email, profile: await getProfile(env.DB, email) };
          return json(session);
        }
        if (pathname === '/api/profile') return await register(request, env.DB, email);
        return await manageProfiles(request, env.DB, email, target?.[1] ?? null);
      } catch (error) {
        if (error instanceof AccessError) {
          return error.status === 401
            ? problem(401, 'La sesión no es válida o ha caducado.')
            : problem(503, 'El servicio de autenticación no está disponible.');
        }

        return problem(500, 'No se pudo completar la solicitud.');
      }
    },
  };
}
