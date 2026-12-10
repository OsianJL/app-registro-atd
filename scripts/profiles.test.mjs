import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const root = new URL('../', import.meta.url);
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
const sessionPath = '/api/session';
const profilePath = '/api/profile';
const adminPath = '/api/admin/agents';
const registration = { atdCode: 'ATD-00', officeId: 'sce-galdar' };

function waitForWorker(child) {
  let output = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => { output = (output + chunk).slice(-6000); });
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Wrangler no está disponible:\n${output}`)), 25_000);
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      reject(new Error(`Wrangler terminó (${code}):\n${output}`));
    });
    child.on('message', (message) => {
      const { event, port } = JSON.parse(message);
      if (event === 'DEV_SERVER_READY' && Number.isInteger(port) && port > 0) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${port}`);
      }
    });
  });
}

async function setup(context, config = 'wrangler.local.jsonc') {
  const directory = await mkdtemp(join(tmpdir(), 'atd-profiles-'));
  let child;
  let stopped;
  context.after(async () => {
    if (child) {
      child.kill();
      await stopped;
    }
    await rm(directory, { recursive: true, force: true });
  });

  const assets = join(directory, 'assets');
  await mkdir(assets);
  await writeFile(join(assets, 'index.html'), '<!doctype html><title>Fixture ATD</title>');
  await writeFile(join(assets, 'fixture.js'), 'export {};');

  const local = ['--config', config, '--local', '--persist-to', join(directory, 'state')];
  const options = {
    cwd: root,
    env: { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false', XDG_CONFIG_HOME: directory },
  };
  const run = (args) => exec(process.execPath, [wrangler, ...args, ...local], {
    ...options,
    timeout: 25_000,
  });
  if (config === 'wrangler.local.jsonc') {
    await run(['d1', 'migrations', 'apply', 'DB']);
  }

  child = spawn(process.execPath, [
    wrangler, 'dev', ...local, '--ip', '127.0.0.1', '--port', '0', '--inspector-port', '0', '--assets', assets,
  ], { ...options, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  stopped = new Promise((resolve) => child.once('close', resolve));
  const origin = await waitForWorker(child);

  async function request(path, { actor, body, method = 'GET', headers = {} } = {}) {
    const requestHeaders = new Headers();
    if (actor) requestHeaders.set('X-ATD-Local-Actor', actor);
    if (body !== undefined) {
      requestHeaders.set('Origin', origin);
      requestHeaders.set('Content-Type', 'application/json');
    }
    for (const [name, value] of Object.entries(headers)) {
      if (value === null) requestHeaders.delete(name);
      else requestHeaders.set(name, value);
    }
    const response = await fetch(origin + path, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(8_000),
    });
    assert.match(response.headers.get('Content-Type') ?? '', /^application\/json\b/);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    return { status: response.status, data: await response.json() };
  }

  async function expectStatus(path, status, options) {
    const response = await request(path, options);
    assert.equal(response.status, status, `${options?.method ?? 'GET'} ${path}`);
    return response.data;
  }

  function bootstrapAdmin() {
    return run(['d1', 'execute', 'DB', '--command',
      "UPDATE agents SET role = 'admin', approved = 1, active = 1 WHERE email = 'admin@example.test';",
    ]);
  }

  return { origin, request, expectStatus, bootstrapAdmin };
}

test('perfiles y permisos del Worker con D1 local aislado', { timeout: 90_000 }, async (suite) => {
  const { request, expectStatus, bootstrapAdmin } = await setup(suite);

  function register(actor, body, headers) {
    return request(profilePath, { actor, body, method: 'POST', headers });
  }

  await suite.test('la identidad local distingue actores y rechaza una identidad desconocida', async () => {
    assert.deepEqual(await expectStatus(sessionPath, 200), { email: 'agente@example.test', profile: null });
    assert.deepEqual(await expectStatus(sessionPath, 200, { actor: 'other' }), {
      email: 'otro@example.test',
      profile: null,
    });
    await expectStatus(sessionPath, 401, { actor: 'desconocido' });
    await expectStatus(adminPath, 403, { actor: 'agent' });
  });

  await suite.test('el registro exige origen local, JSON y solo valores de los catálogos', async () => {
    for (const [headers, status] of [
      [{ Origin: null }, 403],
      [{ Origin: 'https://fuera.example.test' }, 403],
      [{ 'Content-Type': 'text/plain' }, 415],
    ]) {
      assert.equal((await register('agent', registration, headers)).status, status);
    }

    for (const body of [
      { ...registration, email: 'otro@example.test' },
      { ...registration, role: 'admin' },
      { ...registration, status: 'active' },
      { ...registration, atdCode: 'ATD-61' },
      { ...registration, officeId: 'Gáldar' },
      [registration],
    ]) {
      assert.equal((await register('agent', body)).status, 400);
    }
    assert.equal((await expectStatus(sessionPath, 200, { actor: 'agent' })).profile, null);
  });

  let agent;
  await suite.test('el perfil se asocia a la identidad verificada y queda pendiente', async () => {
    assert.deepEqual(await register('agent', registration), { status: 201, data: { status: 'pending' } });
    const session = await expectStatus(sessionPath, 200, { actor: 'agent' });
    assert.equal(session.email, 'agente@example.test');
    agent = session.profile;
    assert.equal(agent.email, session.email);
    assert.ok(agent.id);
    assert.ok(Number.isFinite(Date.parse(agent.emailVerifiedAt)));
    assert.equal(agent.atdCode, 'ATD-00');
    assert.equal(agent.officeId, 'sce-galdar');
    assert.equal(agent.employmentOffice, 'Gáldar');
    assert.equal(agent.role, 'agent');
    assert.equal(agent.status, 'pending');
    await expectStatus(adminPath, 403, { actor: 'agent' });
    assert.equal((await register('agent', { ...registration, atdCode: 'ATD-02' })).status, 409);
    assert.equal((await register('other', registration)).status, 409);
    assert.equal((await expectStatus(sessionPath, 200, { actor: 'other' })).profile, null);
  });

  await suite.test('dos altas simultáneas solo asignan el código ATD una vez', async () => {
    const actors = ['other', 'concurrent'];
    const input = { ...registration, atdCode: 'ATD-01' };
    const responses = await Promise.all(actors.map((actor) => register(actor, input)));
    assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);

    const sessions = await Promise.all(actors.map((actor) => expectStatus(sessionPath, 200, { actor })));
    for (const [index, { profile }] of sessions.entries()) {
      if (responses[index].status === 201) assert.equal(profile.atdCode, 'ATD-01');
      else assert.equal(profile, null);
    }
  });

  await suite.test('solo un administrador activo gestiona perfiles ajenos', async () => {
    const adminInput = { ...registration, atdCode: 'ATD-60' };
    assert.equal((await register('admin', adminInput)).status, 201);
    await expectStatus(adminPath, 403, { actor: 'admin' });
    await bootstrapAdmin();

    const { profile: admin } = await expectStatus(sessionPath, 200, { actor: 'admin' });
    assert.equal(admin.role, 'admin');
    assert.equal(admin.status, 'active');
    const { agents } = await expectStatus(adminPath, 200, { actor: 'admin' });
    assert.equal(agents.length, 3);
    assert.equal(agents.find(({ id }) => id === agent.id).status, 'pending');

    const patch = (id, status, body, actor = 'admin', headers) => expectStatus(
      `${adminPath}/${id}`, status, { actor, body, method: 'PATCH', headers },
    );
    await patch(admin.id, 403, { officeId: 'sce-guimar' });
    await patch(agent.id, 403, { status: 'active' }, 'agent');
    await patch(agent.id, 403, { status: 'active' }, 'admin', { Origin: 'https://fuera.example.test' });
    await patch(agent.id, 400, { role: 'admin' });
    await patch(agent.id, 400, { officeId: 'sce-desconocida' });
    await patch(agent.id, 409, { atdCode: 'ATD-01' });
    await patch('perfil-inexistente', 404, { status: 'active' });

    await patch(agent.id, 200, { atdCode: 'ATD-02', officeId: 'sce-guimar', status: 'active' });
    const { profile: active } = await expectStatus(sessionPath, 200, { actor: 'agent' });
    assert.equal(active.status, 'active');
    assert.equal(active.role, 'agent');
    assert.equal(active.atdCode, 'ATD-02');
    assert.equal(active.officeId, 'sce-guimar');
    assert.equal(active.employmentOffice, 'Güímar');
    await expectStatus(adminPath, 403, { actor: 'agent' });
    await patch(agent.id, 403, { officeId: 'sce-galdar' }, 'agent');
    assert.equal((await register('agent', registration)).status, 409);

    await patch(agent.id, 200, { status: 'inactive' });
    assert.equal((await expectStatus(sessionPath, 200, { actor: 'agent' })).profile.status, 'inactive');
    await expectStatus(adminPath, 403, { actor: 'agent' });
    await patch(agent.id, 200, { status: 'active' });
    assert.equal((await expectStatus(sessionPath, 200, { actor: 'agent' })).profile.status, 'active');
  });
});

test('el Worker público sirve la demostración y exige Access para toda la API', { timeout: 45_000 }, async (suite) => {
  const { origin, expectStatus } = await setup(suite, 'wrangler.jsonc');
  for (const [path, content] of [['/', 'Fixture ATD'], ['/fixture.js', 'export {};']]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes(content));
  }
  for (const [method, path, body] of [
    ['GET', '/api/health'],
    ['GET', sessionPath],
    ['GET', adminPath],
    ['POST', profilePath, registration],
    ['PATCH', `${adminPath}/demo`, { status: 'active' }],
  ]) {
    await expectStatus(path, 401, {
      method,
      body,
      actor: 'admin',
      headers: { 'Cf-Access-Authenticated-User-Email': 'admin@example.test', 'X-Demo-Role': 'admin' },
    });
  }
});
