import { languageEntries } from './catalogs/languages.ts';
import { nationalityEntries } from './catalogs/nationalities.ts';

type OptionDefinition<Id extends string> = readonly [id: Id, exportValue: string, label?: string];

export type CatalogOption<Id extends string = string> = Readonly<{
  id: Id;
  label: string;
  exportValue: string;
}>;

function defineOptions<const Id extends string>(
  definitions: readonly OptionDefinition<Id>[],
): readonly CatalogOption<Id>[] {
  return definitions.map(([id, exportValue, label = exportValue]) => ({ id, label, exportValue }));
}

export const placeholder = 'Elegir';

export const catalogs = {
  ageGroup: defineOptions([
    ['18-29', '18-29'],
    ['30-44', '30-44'],
    ['45-59', '45-59'],
    ['60-plus', '60+'],
  ]),
  sex: defineOptions([
    ['hombre', 'Hombre'],
    ['mujer', 'Mujer'],
    ['no-indica', 'No indica'],
  ]),
  nationality: defineOptions(nationalityEntries),
  primaryLanguage: defineOptions(languageEntries),
  // Los valores oficiales conservan los espacios iniciales de la lista del Excel.
  vulnerableGroup: defineOptions([
    ['no', 'No'],
    ['mayores-de-45', ' Mayores de 45', 'Mayores de 45'],
    ['desempleados-prolongados', ' Desempleados prolongados', 'Desempleados prolongados'],
    ['mujeres-desfavorecidas', ' Mujeres desfavorecidas', 'Mujeres desfavorecidas'],
    ['baja-cualificacion', ' Baja cualificación', 'Baja cualificación'],
    ['en-exclusion', ' En exclusión', 'En exclusión'],
    ['con-discapacidad', ' Con discapacidad', 'Con discapacidad'],
    ['brecha-digital', ' Brecha digital', 'Brecha digital'],
    ['extranjeria', ' Extranjería', 'Extranjería'],
  ]),
  barriers: defineOptions([
    ['intelectual-y-psiquica', 'Intelectual y psíquica'],
    ['auditiva', 'auditiva'],
    ['fisica-o-motriz', 'física o motriz'],
    ['visual', 'visual'],
    ['multisensorial', 'multisensorial', 'Multisensorial'],
  ]),
  assistance: defineOptions([
    ['ninguna', 'Ninguna / Informátiva / Consulta'],
    ['parcial', 'Parcial / Acompañamiento / Guiado'],
    [
      'total',
      ' Total / Seguimiento Paso a Paso / Asistencia directa',
      'Total / Seguimiento Paso a Paso / Asistencia directa',
    ],
  ]),
  officeStaffHelp: defineOptions([
    ['no', 'No'],
    ['si', 'Sí'],
  ]),
  primaryDevice: defineOptions([
    ['ninguno', 'Ninguno'],
    ['movil', 'Móvil'],
    ['tablet', 'Tablet'],
    ['portatil', 'Portátil'],
    ['sobremesa', 'Sobremesa'],
  ]),
  identificationMechanism: defineOptions([
    ['clave', 'Cl@ve'],
    ['certificado-digital', 'Certificado Digital'],
    ['dnie', 'DNIe'],
    ['ninguno', 'Ninguno'],
  ]),
  recurringUser: defineOptions([
    ['si', 'Sí'],
    ['no', 'No'],
  ]),
  outcome: defineOptions([
    ['exito', 'Éxito'],
    ['sin-exito', 'Sin Éxito'],
    ['incompleto-parcial', 'Incompleto / Parcial'],
  ]),
} as const;

export type OptionId<K extends keyof typeof catalogs> = (typeof catalogs)[K][number]['id'];
