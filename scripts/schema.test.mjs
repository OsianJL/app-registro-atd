import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { serializeProcedures } from '../src/domain/model.ts';

const migration = readFileSync(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8');
const profileMigration = readFileSync(new URL('../migrations/0002_agent_profiles.sql', import.meta.url), 'utf8');

function openDatabase(context) {
  const database = new DatabaseSync(':memory:', { enableForeignKeyConstraints: true });
  context.after(() => database.close());
  database.exec(migration);
  return database;
}

function insertAgent(database, overrides = {}) {
  database.prepare(`
    INSERT INTO agents (id, email, email_verified_at, atd_code, employment_office, role, active, created_at)
    VALUES ($id, $email, $verifiedAt, $code, 'Oficina de prueba', 'agent', 1, '2026-01-02T10:00:00Z')
  `).run({
    id: 'agent-test-1',
    email: 'agente-1@example.test',
    verifiedAt: '2026-01-02T10:00:00Z',
    code: 'ATD-TEST-1',
    ...overrides,
  });
}

function insertAction(database, overrides = {}) {
  database.prepare(`
    INSERT INTO actions (
      id, agent_id, atd_code, employment_office, action_number, date, age_group, sex,
      postal_code, nationality, primary_language, vulnerable_group, assistance,
      office_staff_help, minutes_spent, primary_device, identification_mechanism,
      alternative_channel, recurring_user, digital_barrier_reason, memo, procedures
    ) VALUES (
      $id, $agentId, $code, 'Oficina de prueba', $actionNumber, '2026-01-02', '18-29', 'no-indica',
      '00017', 'espanola', 'espanol', 'no', 'ninguna',
      'no', $minutes, 'ninguno', 'clave',
      'Ejemplo de canal', 'no', 'Motivo de prueba', 'Texto sintético', $procedures
    )
  `).run({
    id: 'action-test-1',
    agentId: 'agent-test-1',
    code: 'ATD-TEST-1',
    actionNumber: 'REG-0001',
    minutes: 12.5,
    procedures: null,
    ...overrides,
  });
}

test('La migración exige fecha de verificación y evita duplicados de email y código ATD', (context) => {
  const database = openDatabase(context);
  insertAgent(database);
  const otherAgent = { id: 'agent-test-2', email: 'agente-2@example.test', code: 'ATD-TEST-2' };

  assert.throws(() => insertAgent(database, { ...otherAgent, verifiedAt: null }), /NOT NULL constraint failed: agents.email_verified_at/);
  assert.throws(() => insertAgent(database, { ...otherAgent, email: 'AGENTE-1@example.test' }), /UNIQUE constraint failed: agents.email/);
  assert.throws(() => insertAgent(database, { ...otherAgent, code: 'ATD-TEST-1' }), /UNIQUE constraint failed: agents.atd_code/);
});

test('La actuación conserva datos históricos, texto postal, minutos decimales y campos opcionales', (context) => {
  const database = openDatabase(context);
  insertAgent(database);
  insertAction(database);
  database.exec(`
    UPDATE agents SET atd_code = 'ATD-TEST-1-NUEVO', employment_office = 'Otra oficina de prueba'
    WHERE id = 'agent-test-1'
  `);

  const action = database.prepare(`
    SELECT atd_code, employment_office, postal_code, minutes_spent, procedures, outcome, operating_system
    FROM actions WHERE id = ?
  `).get('action-test-1');
  assert.deepEqual({ ...action }, {
    atd_code: 'ATD-TEST-1',
    employment_office: 'Oficina de prueba',
    postal_code: '00017',
    minutes_spent: 12.5,
    procedures: null,
    outcome: null,
    operating_system: null,
  });
});

test('El identificador de actuación es global y el número de registro es único por agente', (context) => {
  const database = openDatabase(context);
  insertAgent(database);
  insertAgent(database, { id: 'agent-test-2', email: 'agente-2@example.test', code: 'ATD-TEST-2' });
  insertAction(database);
  insertAction(database, { id: 'action-test-2', agentId: 'agent-test-2', code: 'ATD-TEST-2' });

  assert.throws(() => insertAction(database, { id: 'action-test-3' }), /UNIQUE constraint failed: actions.agent_id, actions.action_number/);
  assert.throws(() => insertAction(database, {
    agentId: 'agent-test-2',
    code: 'ATD-TEST-2',
    actionNumber: 'REG-0002',
  }), /UNIQUE constraint failed: actions.id/);
  assert.throws(() => insertAction(database, { id: 'action-test-3', agentId: 'agent-no-existe' }), /FOREIGN KEY constraint failed/);
  assert.throws(() => database.exec("DELETE FROM agents WHERE id = 'agent-test-1'"), /FOREIGN KEY constraint failed/);
});

test('La columna TEXT admite el array JSON de trámites y la lista vacía canónica', (context) => {
  const database = openDatabase(context);
  insertAgent(database);
  const procedures = ['Primer trámite, prueba', 'Segundo trámite con "comillas"'];
  insertAction(database, { procedures: serializeProcedures(procedures) });
  insertAction(database, {
    id: 'action-test-2',
    actionNumber: 'REG-0002',
    procedures: serializeProcedures([]),
  });

  const findProcedures = database.prepare('SELECT procedures FROM actions WHERE id = ?');
  assert.deepEqual(JSON.parse(findProcedures.get('action-test-1').procedures), procedures);
  assert.equal(findProcedures.get('action-test-2').procedures, '[]');
});

test('Las barreras se consultan individualmente y dependen de la actuación', (context) => {
  const database = openDatabase(context);
  insertAgent(database);
  insertAction(database);
  const insertBarrier = database.prepare('INSERT INTO action_barriers (action_id, barrier_id) VALUES (?, ?)');

  insertBarrier.run('action-test-1', 'auditiva');
  insertBarrier.run('action-test-1', 'visual');
  assert.throws(() => insertBarrier.run('action-test-1', 'auditiva'), /UNIQUE constraint failed/);
  assert.throws(() => insertBarrier.run('action-no-existe', 'visual'), /FOREIGN KEY constraint failed/);

  const findByBarrier = database.prepare('SELECT action_id FROM action_barriers WHERE barrier_id = ?');
  assert.equal(findByBarrier.get('visual').action_id, 'action-test-1');
  assert.equal(findByBarrier.get('multisensorial'), undefined);
  assert.deepEqual(database.prepare('PRAGMA foreign_key_check').all(), []);

  database.exec("DELETE FROM actions WHERE id = 'action-test-1'");
  assert.equal(findByBarrier.get('visual'), undefined);
});

test('La migración de perfiles conserva los agentes, sus estados y las actuaciones existentes', (context) => {
  const database = openDatabase(context);
  insertAgent(database);
  insertAgent(database, { id: 'agent-test-2', email: 'agente-2@example.test', code: 'ATD-TEST-2' });
  insertAction(database);
  database.exec(`
    UPDATE agents SET employment_office = 'Güímar' WHERE id = 'agent-test-1';
    UPDATE agents SET active = 0 WHERE id = 'agent-test-2';
  `);

  database.exec(profileMigration);

  const profiles = database.prepare(`
    SELECT approved, active, office_id, employment_office FROM agents ORDER BY id
  `).all().map((row) => ({ ...row }));
  assert.deepEqual(profiles, [
    { approved: 1, active: 1, office_id: 'sce-guimar', employment_office: 'Güímar' },
    { approved: 1, active: 0, office_id: null, employment_office: 'Oficina de prueba' },
  ]);
  const action = database.prepare('SELECT agent_id, employment_office FROM actions').get();
  assert.deepEqual({ ...action }, { agent_id: 'agent-test-1', employment_office: 'Oficina de prueba' });
  assert.deepEqual(database.prepare('PRAGMA foreign_key_check').all(), []);
});
