import assert from 'node:assert/strict';
import test from 'node:test';
import { atdCodes, getOffice, isAtdCode, offices } from '../src/domain/agents.ts';

test('el catálogo contiene los 61 códigos ATD en orden y con dos dígitos', () => {
  const expected = Array.from({ length: 61 }, (_, number) => (
    `ATD-${String(number).padStart(2, '0')}`
  ));

  assert.deepEqual(atdCodes, expected);
  assert.ok(expected.every(isAtdCode));

  for (const value of ['ATD-0', 'ATD-000', 'ATD-61', 'ATD-99', 'atd-00', ' ATD-00', 'ATD-60\n', 0, null]) {
    assert.equal(isAtdCode(value), false);
  }
});

test('el catálogo de oficinas conserva los 30 identificadores y nombres originales', () => {
  const expected = `
sce-arenales|Arenales
sce-arucas|Arucas
sce-ciudad-alta|Ciudad Alta
sce-galdar|Gáldar
sce-ingenio|Ingenio
sce-maspalomas|Maspalomas
sce-primero-de-mayo|Primero de Mayo
sce-puerto|Puerto
sce-telde|Telde
sce-vecindario|Vecindario
sce-puerto-del-rosario|Puerto del Rosario
sce-gran-tarajal|Gran Tarajal
sce-arrecife|Arrecife
sce-tegueste|Tegueste
sce-tome-cano|Tomé Cano
sce-tacoronte|Tacoronte
sce-puerto-de-la-cruz|Puerto de la Cruz
sce-los-cristianos|Los Cristianos
sce-la-orotava|La Orotava
sce-la-laguna|La Laguna
sce-islas-canarias|Islas Canarias
sce-icod-de-los-vinos|Icod de los Vinos
sce-guimar|Güímar
sce-guia-de-isora|Guía de Isora
sce-granadilla-de-abona|Granadilla de Abona
sce-barranco-grande|Barranco Grande
sce-santa-cruz-de-la-palma|Santa Cruz de La Palma
sce-los-llanos|Los Llanos
sce-san-sebastian-de-la-gomera|San Sebastián de La Gomera
sce-valverde|Valverde
`.trim().split('\n').map((entry) => {
    const [id, name] = entry.split('|');
    return { id, name };
  });

  assert.equal(offices.length, 30);
  assert.deepEqual(offices, expected);
  assert.deepEqual(expected.map(({ id }) => getOffice(id)), expected);
  assert.equal(getOffice('Gáldar'), undefined);
  assert.equal(getOffice('sce-desconocida'), undefined);
  assert.equal(getOffice({ id: 'sce-galdar' }), undefined);
});
