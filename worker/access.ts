import { createRemoteJWKSet, errors, jwtVerify } from 'jose';

export interface AccessEnvironment {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
}

export interface AccessIdentity {
  email: string;
}

export class AccessError extends Error {
  readonly status: 401 | 503;

  constructor(status: 401 | 503) {
    super(status === 401 ? 'Autenticación requerida' : 'Autenticación no disponible');
    this.name = 'AccessError';
    this.status = status;
  }
}

const teamDomainPattern = /^(?:https:\/\/)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com)$/i;
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getKeySet(issuer: string) {
  const cached = keySets.get(issuer);
  if (cached) {
    return cached;
  }

  const path = new URL('/cdn-cgi/access/certs', issuer);
  const keys = createRemoteJWKSet(path, { timeoutDuration: 5_000 });
  keySets.set(issuer, keys);
  return keys;
}

export async function verifyAccessIdentity(request: Request, env: AccessEnvironment): Promise<AccessIdentity> {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) {
    throw new AccessError(401);
  }

  const hostname = env.ACCESS_TEAM_DOMAIN?.trim().match(teamDomainPattern)?.[1];
  const audience = env.ACCESS_AUD?.trim();
  if (!hostname || !audience) {
    throw new AccessError(503);
  }

  // The issuer and key endpoint come solely from this app's trusted configuration.
  const issuer = `https://${hostname.toLowerCase()}`;
  const keys = getKeySet(issuer);
  const now = new Date();

  try {
    const { payload } = await jwtVerify(token, async (header, jws) => {
      try {
        return await keys(header, jws);
      } catch (error) {
        const badKey = error instanceof errors.JWKSNoMatchingKey || error instanceof errors.JWKSMultipleMatchingKeys;
        throw new AccessError(badKey ? 401 : 503);
      }
    }, {
      algorithms: ['RS256'],
      issuer,
      audience,
      typ: 'JWT',
      currentDate: now,
      requiredClaims: ['exp', 'iat', 'nbf', 'sub', 'type', 'email'],
    });

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const issuedAt = payload.iat ?? NaN;
    if (payload.type !== 'app' || typeof payload.sub !== 'string' || payload.sub.trim() === ''
      || !Number.isFinite(issuedAt) || issuedAt > Math.floor(now.getTime() / 1000)
      || !Number.isFinite(payload.exp) || !Number.isFinite(payload.nbf)
      || !/^[^@\s\p{C}]+@[^@\s\p{C}]+$/u.test(email)) {
      throw new AccessError(401);
    }

    return { email };
  } catch (error) {
    throw error instanceof AccessError ? error : new AccessError(401);
  }
}
