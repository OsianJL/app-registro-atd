import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogs, placeholder } from '../src/domain/catalogs.ts';
import { officialHeaders, toOfficialCsv, toOfficialRow } from '../src/domain/export.ts';
import {
  actionFields,
  getActionField,
  getLocalActionDate,
  serializeProcedures,
  snapshotAgent,
} from '../src/domain/model.ts';
import { validateAction, validateProcedure } from '../src/domain/validation.ts';

const expectedHeaders = [
  'Código de ATD',
  'Oficina de Empleo',
  'Registro de acción',
  'Fecha',
  'Grupo Etario',
  'Sexo',
  'Código Postal',
  'Nacionalidad',
  'Idioma principal',
  'Colectivo vulnerable',
  'Indicadores de vulnerabilidad',
  'Diversidad',
  'Trámite/s realizado/s',
  'Asistencia requerida',
  'Ayuda de personal de oficina',
  'Tiempo empleado (min)',
  'Dispositivo principal de uso',
  'Sistema Operativo',
  'Mecanismo de ID más utilizado',
  'Canal alternativo si no puede digitalmente',
  'Usuario recurrente',
  '¿Por qué no ha realizado el trámite digitalmente?',
  'Detalles de la actuación (Memo)',
  'Resultado de la atención',
];

const expectedNationalities = `Afgana, Albanesa, Alemana, Andorrana, Angoleña, Angolana, Antiguana, Saudí, Saudita, Argelina,
Argentina, Armenia, Australiana, Austriaca, Austríaca, Azerbaiyana, Bahameña, Bangladesí,
Barbadense, Bareiní, Belga, Beliceña, Beninesa, Bielorrusa, Birmana, Boliviana, Bosnia,
Bosnioherzegovina, Botsuana, Brasileña, Brasilera, Bruneana, Búlgara, Burkinesa, Burundesa,
Butanesa, Caboverdiana, Camboyana, Camerunesa, Canadiense, Catarí, Chadiana, Chilena, China,
Chipriota, Vaticana, Colombiana, Comorense, Norcoreana, Surcoreana, Marfileña, Costarricense,
Croata, Cubana, Danesa, Dominiquesa, Ecuatoriana, Egipcia, Salvadoreña, Emiratí, Eritrea, Eslovaca,
Eslovena, Española, Estadounidense, Estonia, Etíope, Filipina, Finlandesa, Fiyiana, Francesa,
Gabonesa, Gambiana, Georgiana, Ghanesa, Granadina, Griega, Guatemalteca, Ecuatoguineana, Guineana,
Guyanesa, Haitiana, Hondureña, Húngara, India, Indonesia, Iraquí, Iraní, Irlandesa, Islandesa,
Marshalesa, Salomonense, Israelí, Italiana, Jamaicana, Jamaiquina, Japonesa, Jordana, Kazaja,
Keniana, Keniata, Kirguís, Kirguisa, Kiribatiana, Kuwaití, Laosiana, Lesotense, Letona, Libanesa,
Liberiana, Libia, Liechtensteiniana, Lituana, Luxemburguesa, Malgache, Malasia, Malauí, Maldiva,
Maliense, Malí, Maltesa, Marroquí, Mauriciana, Mauritana, Mexicana, Micronesia, Moldava, Monegasca,
Mongola, Montenegrina, Mozambiqueña, Namibia, Nauruana, Nepalesa, Nepalí, Nicaragüense, Nigerina,
Nigeriana, Noruega, Neozelandesa, Omaní, Neerlandesa, Pakistaní, Palauana, Palestina, Panameña,
Papú, Paraguaya, Peruana, Polaca, Portuguesa, Británica, Centroafricana, Checa, Macedonia,
Congoleña, Dominicana, Sudafricana, Ruandesa, Rumana, Rusa, Samoana, Cristobaleña, Sanmarinense,
Sanvicentina, Santalucense, Santotomense, Senegalesa, Serbia, Seychellense, Sierraleonesa,
Singapurense, Siria, Somalí, Ceilanesa, Ceilandesa, Esrilanquesa, Suazi, Sursudanesa, Sudanesa,
Sueca, Suiza, Surinamesa, Tailandesa, Tanzana, Tayika, Timorense, Togolesa, Tongana, Trinitense,
Tunecina, Turcomana, Turkmena, Turca, Tuvaluana, Ucraniana, Ugandesa, Uruguaya, Uzbeka, Vanuatuense,
Venezolana, Vietnamita, Yemení, Yibutiana, Zambiana, Zimbabuense`.split(/,\s*/);
const expectedLanguages = `Español, Castellano, Catalán, Valenciano, Gallego, Euskera, Vasco, Aranés, Occitano, Asturiano,
Bable, Leonés, Aragonés, Fala, Portugués, Tamazight, Bereber, Árabe, Dariya, Inglés, Rumano,
Francés, Alemán, Italiano, Chino, Mandarín, Ucraniano, Ruso, Búlgaro, Polaco, Neerlandés, Holandés,
Urdu, Panyabí, Bengalí, Wólof`.split(/,\s*/);

function action(overrides = {}) {
  return {
    id: 'actuacion-ficticia',
    agentId: 'agente-ficticio',
    atdCode: 'ATD-FICTICIO',
    employmentOffice: 'Oficina ficticia',
    actionNumber: 'REG-0001',
    date: '2026-12-09',
    ageGroup: '18-29',
    sex: 'no-indica',
    postalCode: '00123',
    nationality: 'espanola',
    primaryLanguage: 'espanol',
    vulnerableGroup: 'no',
    vulnerabilityIndicators: null,
    barriers: [],
    procedures: [],
    assistance: 'ninguna',
    officeStaffHelp: 'si',
    minutesSpent: 12.5,
    primaryDevice: 'movil',
    operatingSystem: 'Sistema de prueba',
    identificationMechanism: 'ninguno',
    alternativeChannel: 'Canal de prueba',
    recurringUser: 'no',
    digitalBarrierReason: 'Motivo de prueba',
    memo: 'Detalle de prueba',
    outcome: null,
    ...overrides,
  };
}

test('la fila mantiene los 24 encabezados oficiales y excluye los IDs técnicos', () => {
  assert.deepEqual(officialHeaders, expectedHeaders);
  assert.deepEqual(toOfficialRow(action()), [
    'ATD-FICTICIO', 'Oficina ficticia', 'REG-0001', '2026-12-09', '18-29',
    'No indica', '00123', 'Española', 'Español', 'No', '', 'ninguna', '',
    'Ninguna / Informátiva / Consulta', 'Sí', 12.5, 'Móvil', 'Sistema de prueba',
    'Ninguno', 'Canal de prueba', 'No', 'Motivo de prueba', 'Detalle de prueba', '',
  ]);
});

test('los 206 gentilicios y 36 idiomas mantienen sus denominaciones y su orden', () => {
  assert.equal(placeholder, 'Elegir');

  for (const [catalog, expected, size] of [
    [catalogs.nationality, expectedNationalities, 206],
    [catalogs.primaryLanguage, expectedLanguages, 36],
  ]) {
    assert.equal(catalog.length, size);
    assert.deepEqual(catalog.map(({ label }) => label), expected);
    assert.deepEqual(catalog.map(({ exportValue }) => exportValue), expected);
  }

  for (const catalog of Object.values(catalogs)) {
    assert.equal(new Set(catalog.map(({ id }) => id)).size, catalog.length);
    assert.ok(catalog.every(({ id, label }) => id && label !== placeholder));
  }
});

test('solo diversidad admite varias opciones y los demás catálogos admiten una', () => {
  const single = Object.entries(actionFields).filter(([, { kind }]) => kind === 'single');
  const multiple = Object.entries(actionFields).filter(([, { kind }]) => kind === 'multiple');
  assert.deepEqual(single.map(([field]) => field), [
    'ageGroup', 'sex', 'nationality', 'primaryLanguage', 'vulnerableGroup',
    'assistance', 'officeStaffHelp', 'primaryDevice', 'identificationMechanism', 'recurringUser',
    'outcome',
  ]);
  assert.deepEqual(multiple.map(([field]) => field), ['barriers']);
  assert.equal(getActionField('barriers').label, 'Barrera funcional');
  assert.equal(getActionField('barriers').header, 'Diversidad');

  for (const [field, { catalog }] of single) {
    const [option] = catalogs[catalog];
    assert.equal(validateAction(action({ [field]: [option.id] }))[field], 'invalid');
    assert.equal(validateAction(action({ [field]: 'no-autorizado' }))[field], 'invalid');
  }

  assert.equal(validateAction(action({ barriers: 'visual' })).barriers, 'invalid');
  assert.equal(validateAction(action({ barriers: ['no-autorizada'] })).barriers, 'invalid');
  assert.equal(validateAction(action({ barriers: ['visual', 'visual'] })).barriers, 'invalid');
  assert.equal(validateAction(action({ barriers: Array(1) })).barriers, 'invalid');
  assert.equal(actionFields.nationality.searchable, true);
  assert.equal(actionFields.primaryLanguage.searchable, true);
  assert.deepEqual(validateAction(action({
    barriers: ['auditiva', 'visual'],
    vulnerabilityIndicators: 'Texto de prueba',
  })), {});
});

test('fecha de actuación local y datos históricos obtenidos del perfil', () => {
  assert.equal(getLocalActionDate(new Date(2026, 0, 3, 0, 1)), '2026-01-03');
  const agent = {
    id: 'agente-ficticio',
    atdCode: 'ATD-FICTICIO',
    employmentOffice: 'Oficina ficticia',
  };

  const snapshot = snapshotAgent(agent);
  agent.employmentOffice = 'Otra oficina ficticia';
  assert.deepEqual(snapshot, {
    agentId: 'agente-ficticio',
    atdCode: 'ATD-FICTICIO',
    employmentOffice: 'Oficina ficticia',
  });
});

test('la fecha y el número de registro conservan sus representaciones técnicas', () => {
  assert.deepEqual(validateAction(action({ date: '2028-02-29', actionNumber: 'REG-10000' })), {});
  assert.deepEqual(validateAction(action({ date: '2026-02-29', actionNumber: 'REG-1' })), {
    date: 'invalid',
    actionNumber: 'invalid',
  });
  assert.equal(validateAction(action({ actionNumber: 'REG-0000' })).actionNumber, 'invalid');
});

test('los campos obligatorios de la macro requieren un valor', () => {
  const required = [
    'atdCode', 'employmentOffice', 'date', 'ageGroup', 'sex', 'postalCode',
    'nationality', 'primaryLanguage', 'vulnerableGroup', 'assistance',
    'officeStaffHelp', 'minutesSpent', 'primaryDevice', 'identificationMechanism',
    'alternativeChannel', 'recurringUser', 'digitalBarrierReason', 'memo',
  ];

  for (const field of required) {
    assert.equal(validateAction(action({ [field]: undefined }))[field], 'required', field);
  }

  assert.deepEqual(validateAction(action({ procedures: undefined, outcome: undefined })), {});
  assert.deepEqual(validateAction(action({ minutesSpent: 0 })), {});
  assert.equal(validateAction(action({ minutesSpent: Infinity })).minutesSpent, 'invalid');
});

test('los demás catálogos mantienen todas las opciones originales de exportación', () => {
  const expected = {
    ageGroup: ['18-29', '30-44', '45-59', '60+'],
    sex: ['Hombre', 'Mujer', 'No indica'],
    vulnerableGroup: [
      'No', ' Mayores de 45', ' Desempleados prolongados', ' Mujeres desfavorecidas',
      ' Baja cualificación', ' En exclusión', ' Con discapacidad', ' Brecha digital', ' Extranjería',
    ],
    barriers: ['Intelectual y psíquica', 'auditiva', 'física o motriz', 'visual', 'multisensorial'],
    assistance: [
      'Ninguna / Informátiva / Consulta',
      'Parcial / Acompañamiento / Guiado',
      ' Total / Seguimiento Paso a Paso / Asistencia directa',
    ],
    officeStaffHelp: ['No', 'Sí'],
    primaryDevice: ['Ninguno', 'Móvil', 'Tablet', 'Portátil', 'Sobremesa'],
    identificationMechanism: ['Cl@ve', 'Certificado Digital', 'DNIe', 'Ninguno'],
    recurringUser: ['Sí', 'No'],
    outcome: ['Éxito', 'Sin Éxito', 'Incompleto / Parcial'],
  };

  for (const [catalog, values] of Object.entries(expected)) {
    assert.deepEqual(catalogs[catalog].map(({ exportValue }) => exportValue), values, catalog);
  }
});

test('el dominio aplica los límites configurados sin modificar el texto recibido', () => {
  const limits = {
    postalCode: 5,
    vulnerabilityIndicators: 1000,
    procedures: 150,
    operatingSystem: 100,
    alternativeChannel: 250,
    digitalBarrierReason: 500,
    memo: 2000,
  };
  const configured = Object.entries(actionFields)
    .filter(([, field]) => 'maxLength' in field)
    .map(([id, field]) => [id, field.maxLength]);
  assert.deepEqual(Object.fromEntries(configured), limits);

  for (const [field, limit] of Object.entries(limits)) {
    const text = 'á'.repeat(limit);
    const excess = text + 'x';
    const valid = field === 'procedures' ? [text, text] : text;
    const invalid = field === 'procedures' ? [text, excess] : excess;
    assert.deepEqual(validateAction(action({ [field]: valid })), {});

    const record = action({ [field]: invalid });
    assert.equal(validateAction(record)[field], 'tooLong', field);
    assert.deepEqual(record[field], field === 'procedures' ? [text, excess] : excess);
  }
});

test('los trámites admiten una lista ordenada de textos no vacíos y se serializan como JSON', () => {
  assert.equal(getActionField('procedures').kind, 'text-list');
  assert.deepEqual(validateAction(action()), {});
  assert.equal(serializeProcedures([]), '[]');

  const procedures = ['Trámite de prueba', 'Otro trámite, con "comillas"'];
  assert.deepEqual(validateAction(action({ procedures })), {});
  assert.deepEqual(JSON.parse(serializeProcedures(procedures)), procedures);
  for (const invalid of ['', 'Trámite antiguo', null, [''], ['  \t '], [5], Array(1)]) {
    assert.equal(validateAction(action({ procedures: invalid })).procedures, 'invalid');
  }
  assert.equal(validateProcedure('  \t '), 'invalid');
  assert.equal(validateProcedure('x'.repeat(151)), 'tooLong');
  assert.equal(validateProcedure('x'.repeat(150)), undefined);
});

test('el sistema operativo es obligatorio cuando se usa un dispositivo', () => {
  assert.deepEqual(validateAction(action({ operatingSystem: null })), { operatingSystem: 'required' });
  assert.deepEqual(validateAction(action({ primaryDevice: 'ninguno', operatingSystem: null })), {});
});

test('los indicadores se exigen con un colectivo vulnerable o una barrera', () => {
  for (const [vulnerableGroup, barriers, required] of [
    ['no', [], false],
    ['no', ['auditiva'], true],
    ['extranjeria', [], true],
    ['extranjeria', ['visual'], true],
  ]) {
    const draft = action({ vulnerableGroup, barriers });
    assert.deepEqual(validateAction(draft), required ? { vulnerabilityIndicators: 'required' } : {});
    assert.deepEqual(validateAction({ ...draft, vulnerabilityIndicators: 'Texto de prueba' }), {});
  }
});

test('la exportación conserva espacios originales, resultado e indicadores aplicables', () => {
  const row = toOfficialRow(action({
    vulnerableGroup: 'extranjeria',
    vulnerabilityIndicators: 'Indicador ficticio',
    assistance: 'total',
    procedures: ['Trámite ficticio'],
    outcome: 'incompleto-parcial',
  }));

  assert.equal(row[5], 'No indica');
  assert.equal(row[9], ' Extranjería');
  assert.equal(row[10], 'Indicador ficticio');
  assert.equal(row[12], 'Trámite ficticio');
  assert.equal(row[13], ' Total / Seguimiento Paso a Paso / Asistencia directa');
  assert.equal(row[23], 'Incompleto / Parcial');

  const nonApplicable = toOfficialRow(action({ vulnerabilityIndicators: 'Texto que debe omitirse' }));
  assert.equal(nonApplicable[10], '');
  assert.equal(nonApplicable[11], 'ninguna');
});

test('diversidad usa el orden de la macro con una coma y un espacio entre barreras', () => {
  const allBarriers = toOfficialRow(action({
    barriers: ['multisensorial', 'visual', 'fisica-o-motriz', 'auditiva', 'intelectual-y-psiquica'],
    vulnerabilityIndicators: 'Indicador ficticio',
  }));
  assert.deepEqual(allBarriers.slice(10, 12), [
    'Indicador ficticio',
    'Intelectual y psíquica, auditiva, física o motriz, visual, multisensorial',
  ]);

  const twoBarriers = toOfficialRow(action({
    barriers: ['visual', 'auditiva'],
    vulnerabilityIndicators: 'Otro indicador ficticio',
  }));
  assert.deepEqual(twoBarriers.slice(10, 12), ['Otro indicador ficticio', 'auditiva, visual']);
});

test('el CSV conserva el formato y escapa delimitadores, comillas y saltos de línea', () => {
  const csv = toOfficialCsv([action({ memo: 'Atención, "prueba"; opción\nsegunda línea' })]);
  const header = expectedHeaders.map((name) => `"${name}"`).join(';');

  assert.ok(csv.startsWith(`\uFEFF${header}\r\n`));
  assert.ok(csv.includes(';"00123";"Española";"Español";'));
  assert.ok(csv.includes(';12,5;'));
  assert.ok(csv.includes(';"Atención, ""prueba""; opción\nsegunda línea";""'));
});

test('el CSV neutraliza prefijos de fórmula y deja intacta la fila oficial', () => {
  const values = [
    '=1+1', '+1+1', '-1+1', '@SUM(1)', '  =1+1', '\t+1+1', '\n=1+1',
    ' ＝1+1', ' \r', '\uFEFF@SUM(1)',
  ];
  const actions = values.map((memo) => action({ memo }));

  for (const record of actions) {
    assert.equal(toOfficialRow(record)[22], record.memo);
    assert.ok(toOfficialCsv([record]).includes(`;"'${record.memo}";""`), JSON.stringify(record.memo));
  }
});

test('varios trámites se exportan en orden en una sola celda, incluso con fórmulas o comillas', () => {
  const line = 'Atención, "prueba"; opción';
  const record = action({ procedures: [line, '=1+1'] });
  const row = toOfficialRow(record);
  assert.equal(row.length, 24);
  assert.equal(row[12], `${line}\n=1+1`);
  assert.ok(toOfficialCsv([record]).includes(';"Atención, ""prueba""; opción\n=1+1";'));

  const startsWithFormula = action({ procedures: ['=1+1', line] });
  assert.ok(toOfficialCsv([startsWithFormula]).includes(`;"'=1+1\nAtención, ""prueba""; opción";`));
});
