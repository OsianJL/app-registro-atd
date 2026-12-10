import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { test } from 'node:test';

const legacyLocal = process.argv.includes('--legacy-local');
const origin = new URL(process.argv.slice(2).find((arg) => arg !== '--legacy-local') ?? 'http://127.0.0.1:4173');

function request(path, { method = 'GET', navigation = false } = {}) {
  const url = new URL(path, origin);
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;

  // Node's fetch sets Sec-Fetch-Mode itself, so send navigation headers directly.
  return new Promise((resolve, reject) => {
    const request = send(url, {
      method,
      headers: navigation ? { Accept: 'text/html', 'Sec-Fetch-Mode': 'navigate' } : {},
      signal: AbortSignal.timeout(10_000),
    }, async (response) => {
      try {
        response.setEncoding('utf8');
        let body = '';
        for await (const chunk of response) {
          body += chunk;
        }
        resolve({ status: response.statusCode, headers: response.headers, body });
      } catch (error) {
        reject(error);
      }
    });
    request.on('error', reject);
    request.end();
  });
}

async function navigate(path) {
  const response = await request(path, { navigation: true });
  assert.equal(response.status, 200, path);
  assert.match(response.headers['content-type'] ?? '', /^text\/html\b/i);
  assert.match(response.body, /\bid=["']root["']/i);
  return response.body;
}

function assertJson(response, status) {
  assert.equal(response.status, status);
  assert.match(response.headers['content-type'] ?? '', /^application\/json\b/i);
}

test('La aplicación sirve el HTML y el módulo de entrada', async () => {
  const html = await navigate('/');
  const modules = [...html.matchAll(/<script\b[^>]*\btype=["']module["'][^>]*>/gi)];
  const entry = modules.at(-1)?.[0].match(/\bsrc=["']([^"']+)["']/i)?.[1];
  assert.ok(entry, 'El HTML debe incluir un módulo de entrada');
  assert.equal(new URL(entry, origin).origin, origin.origin);

  const asset = await request(entry);
  assert.equal(asset.status, 200);
  assert.match(asset.headers['content-type'] ?? '', /javascript\b/i);
  assert.ok(asset.body.trim());
});

for (const path of ['/mis-registros', '/dashboard', '/administracion']) {
  test(`La navegación directa a ${path} carga la aplicación`, async () => {
    await navigate(path);
  });
}

if (legacyLocal) {
  test('GET /api/health devuelve el estado del Worker', async () => {
    const response = await request('/api/health');
    assertJson(response, 200);
    assert.deepEqual(JSON.parse(response.body), { status: 'ok' });
  });

  test('HEAD /api/health devuelve el estado HTTP sin cuerpo', async () => {
    const response = await request('/api/health', { method: 'HEAD' });
    assertJson(response, 200);
    assert.equal(response.body, '');
  });

  test('POST /api/health indica los métodos permitidos', async () => {
    const response = await request('/api/health', { method: 'POST' });
    assertJson(response, 405);
    const methods = (response.headers.allow ?? '').split(',').map((method) => method.trim());
    assert.deepEqual(methods.sort(), ['GET', 'HEAD']);
  });

  for (const path of ['/api', '/api/missing']) {
    test(`GET ${path} devuelve un 404 JSON`, async () => {
      const response = await request(path, { navigation: true });
      assertJson(response, 404);
      JSON.parse(response.body);
    });
  }
} else {
  for (const [method, path] of [
    ['GET', '/api/health'], ['HEAD', '/api/health'], ['GET', '/api/session'],
    ['POST', '/api/profile'], ['GET', '/api/admin/agents'], ['PATCH', '/api/admin/agents/demo'],
  ]) {
    test(`La API exige autenticación en ${method} ${path}`, async () => {
      const response = await request(path, { method, navigation: true });
      assertJson(response, 401);
      if (method === 'HEAD') assert.equal(response.body, '');
      else assert.equal(typeof JSON.parse(response.body).error, 'string');
    });
  }
}
