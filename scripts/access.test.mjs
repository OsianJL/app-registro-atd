import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportJWK, generateKeyPair, SignJWT, UnsecuredJWT } from 'jose';
import { verifyAccessIdentity } from '../worker/access.ts';

const teamDomain = 'atd-unit-test.cloudflareaccess.com';
const issuer = `https://${teamDomain}`;
const audience = 'audiencia-sintetica';
const env = { ACCESS_TEAM_DOMAIN: teamDomain, ACCESS_AUD: audience };
const keyId = 'firma-sintetica';
const accessHeader = 'Cf-Access-Jwt-Assertion';
const appUrl = 'https://atd.example.test/api/session';
const trustedKeys = generateKeyPair('RS256');

function claims(overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: issuer,
    aud: [audience],
    sub: 'usuario-de-prueba',
    type: 'app',
    email: 'Agente@Example.test',
    iat: now - 60,
    nbf: now - 60,
    exp: now + 60,
    ...overrides,
  };
}

async function signedToken(overrides, options = {}) {
  const privateKey = options.privateKey ?? (await trustedKeys).privateKey;
  return new SignJWT(claims(overrides))
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid: keyId, ...options.header })
    .sign(privateKey);
}

function requestWithToken(token) {
  return new Request(appUrl, {
    headers: {
      [accessHeader]: token,
      'Cf-Access-Authenticated-User-Email': 'suplantado@example.test',
    },
  });
}

const unauthorized = { name: 'AccessError', status: 401 };
const unavailable = { name: 'AccessError', status: 503 };

test('solo acepta la identidad del JWT de aplicación de Cloudflare Access', async (context) => {
  const publicKey = await exportJWK((await trustedKeys).publicKey);
  const fetchKeys = context.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(String(url), `${issuer}/cdn-cgi/access/certs`);
    return Response.json({ keys: [{ ...publicKey, alg: 'RS256', kid: keyId, use: 'sig' }] });
  });

  const signed = await signedToken({}, { header: { jku: 'https://keys.example.test/jwks' } });

  await context.test('usa el JWKS configurado, normaliza el email e ignora cabeceras auxiliares', async () => {
    assert.deepEqual(await verifyAccessIdentity(requestWithToken(signed), env), {
      email: 'agente@example.test',
    });
    assert.equal(fetchKeys.mock.callCount(), 1);
    assert.deepEqual(await verifyAccessIdentity(requestWithToken(signed), {
      ...env,
      ACCESS_TEAM_DOMAIN: issuer,
    }), {
      email: 'agente@example.test',
    });
    assert.equal(fetchKeys.mock.callCount(), 1);
  });

  await context.test('rechaza email de cabecera, cuerpo, cookie y token Bearer', async () => {
    const request = new Request(appUrl, {
      method: 'POST',
      headers: {
        'Cf-Access-Authenticated-User-Email': 'suplantado@example.test',
        'Content-Type': 'application/json',
        Cookie: `CF_Authorization=${signed}`,
        Authorization: `Bearer ${signed}`,
      },
      body: JSON.stringify({ email: 'suplantado@example.test' }),
    });
    await assert.rejects(verifyAccessIdentity(request, env), unauthorized);
  });

  await context.test('rechaza firma ajena, algoritmo diferente y token malformado', async () => {
    const { privateKey } = await generateKeyPair('RS256');
    const untrusted = await signedToken({}, { privateKey });
    const unsigned = new UnsecuredJWT(claims()).encode();
    const symmetric = new SignJWT(claims())
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT', kid: keyId })
      .sign(new Uint8Array(32));

    for (const token of [untrusted, unsigned, await symmetric, 'token-malformado', `${signed}, ${signed}`]) {
      await assert.rejects(verifyAccessIdentity(requestWithToken(token), env), unauthorized);
    }

    const unknownKey = await signedToken({}, { header: { kid: 'clave-desconocida' } });
    await assert.rejects(verifyAccessIdentity(requestWithToken(unknownKey), env), unauthorized);
  });

  await context.test('rechaza claims de aplicación incorrectos, vencidos o ausentes', async () => {
    const now = Math.floor(Date.now() / 1000);
    for (const overrides of [
      { iss: 'https://otro-equipo.cloudflareaccess.com' },
      { aud: ['otra-audiencia'] },
      { exp: now - 1 },
      { exp: undefined },
      { nbf: now + 3_600 },
      { iat: now + 3_600 },
      { email: undefined },
      { email: 'sin-email' },
      { email: 'uno@example.test dos@example.test' },
      { sub: '' },
      { sub: undefined, email: undefined, common_name: 'servicio-sintetico' },
      { type: 'org' },
    ]) {
      const token = await signedToken(overrides);
      await assert.rejects(verifyAccessIdentity(requestWithToken(token), env), unauthorized);
    }
    assert.equal(fetchKeys.mock.callCount(), 1);
  });
});

test('una configuración incompleta o un error de JWKS deniega el acceso', async (context) => {
  const unavailableDomain = 'atd-unit-jwks-unavailable.cloudflareaccess.com';
  const unavailableIssuer = `https://${unavailableDomain}`;
  const fetchKeys = context.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(String(url), `${unavailableIssuer}/cdn-cgi/access/certs`);
    return new Response(null, { status: 503 });
  });
  const token = await signedToken({ iss: unavailableIssuer });
  const request = requestWithToken(token);

  for (const invalid of [
    { ACCESS_AUD: audience },
    { ACCESS_TEAM_DOMAIN: teamDomain },
    { ...env, ACCESS_TEAM_DOMAIN: `http://${teamDomain}` },
    { ...env, ACCESS_TEAM_DOMAIN: `${issuer}/otra-ruta` },
    { ...env, ACCESS_TEAM_DOMAIN: `${issuer}@example.test` },
    { ...env, ACCESS_TEAM_DOMAIN: `${teamDomain}.example.test` },
  ]) {
    await assert.rejects(verifyAccessIdentity(request, invalid), unavailable);
  }
  assert.equal(fetchKeys.mock.callCount(), 0);

  await assert.rejects(verifyAccessIdentity(request, { ...env, ACCESS_TEAM_DOMAIN: unavailableDomain }), unavailable);
  assert.equal(fetchKeys.mock.callCount(), 1);
});
