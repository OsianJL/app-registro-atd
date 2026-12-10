import assert from 'node:assert/strict';
import test from 'node:test';
import { changeDemoProfile, createDemoProfiles, demoProfileIds } from '../src/demo/profiles.ts';

test('los perfiles ficticios se crean sin correos y cada visita empieza con una copia nueva', () => {
  const first = createDemoProfiles();
  const second = createDemoProfiles();
  assert.ok(first.every((profile) => !('email' in profile)));
  const target = first.find((profile) => profile.status === 'pending');
  assert.ok(target);
  const updated = changeDemoProfile(first, target.id, { status: 'active', officeId: 'sce-guimar' }).profiles;
  assert.equal(updated.find(({ id }) => id === target.id).employmentOffice, 'Güímar');
  assert.equal(updated.find(({ id }) => id === target.id).status, 'active');
  assert.deepEqual(first, second);
  assert.notEqual(first[0], second[0]);
});

test('la administración ficticia conserva el catálogo y evita duplicados', () => {
  const profiles = createDemoProfiles();
  const target = profiles.find(({ status }) => status === 'pending');
  assert.ok(target);
  assert.equal(changeDemoProfile(profiles, target.id, { atdCode: 'ATD-00' }).error, 'duplicate');
  assert.equal(changeDemoProfile(profiles, target.id, { officeId: 'inexistente' }).error, 'invalid');
  assert.equal(changeDemoProfile(profiles, demoProfileIds.admin, { status: 'inactive' }).error, 'invalid');
});
