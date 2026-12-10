import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readThemePreference, resolveTheme, saveThemePreference } from '../src/theme.ts';

test('el tema sigue al sistema hasta que se elige explícitamente', () => {
  assert.equal(resolveTheme(null, false), 'light');
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

test('solo se persiste la preferencia visual y se ignoran valores desconocidos', (t) => {
  const entries = new Map([['atd-theme', 'invalid']]);
  globalThis.window = {
    localStorage: {
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
    },
    get sessionStorage() {
      assert.fail('El tema no debe usar sessionStorage');
    },
  };
  t.after(() => { delete globalThis.window; });

  assert.equal(readThemePreference(), null);
  assert.deepEqual([...entries], [['atd-theme', 'invalid']]);
  saveThemePreference('dark');
  assert.equal(readThemePreference(), 'dark');
  assert.deepEqual([...entries], [['atd-theme', 'dark']]);
  saveThemePreference('light');
  assert.equal(readThemePreference(), 'light');
  assert.deepEqual([...entries], [['atd-theme', 'light']]);
});

test('la interfaz puede usar el tema aunque el almacenamiento no esté disponible', (t) => {
  globalThis.window = {
    get localStorage() {
      throw new Error('Almacenamiento deshabilitado');
    },
  };
  t.after(() => { delete globalThis.window; });

  assert.equal(readThemePreference(), null);
  assert.doesNotThrow(() => saveThemePreference('dark'));
});
