# Registro de actuaciones ATD

Aplicación web para el registro y análisis de las actuaciones de los Agentes de Transformación Digital. Incluye la navegación base, una ruta de salud y el modelo para validar y exportar actuaciones.

## Requisitos

Usa Node.js 24 LTS (la versión recomendada figura en `.nvmrc`) y npm. Desde la raíz del repositorio:

```sh
npm ci
npm run dev
```

Abre `http://127.0.0.1:5173`. Vite compila el frontend y Wrangler ejecuta el Worker y sirve los archivos estáticos desde el mismo origen. El flujo funciona sin una cuenta de Cloudflare. Después de editar el frontend, ejecuta `npm run build` para regenerar los archivos estáticos. Puedes comprobar el backend con:

```sh
curl -fsS http://127.0.0.1:5173/api/health
```

La ruta responde con HTTP 200 y `{"status":"ok"}`. También admite `HEAD`.

## Compilación y pruebas

```sh
npm run check
npm test
npm run preview
```

`check` comprueba los tipos del frontend, del Worker y de la configuración de Vite, y genera la compilación. `npm test` comprueba el dominio, la exportación y la migración en SQLite en memoria. `preview` sirve la compilación y el Worker en local en `http://127.0.0.1:4173`. Con ese servidor activo, ejecuta la prueba HTTP desde otra terminal.

```sh
npm run test:smoke
```

La prueba comprueba las rutas de la interfaz, la entrega de JavaScript y las respuestas de la API. Para probar el servidor de desarrollo, ejecuta `npm run test:smoke -- http://127.0.0.1:5173`.

## Estructura

| Ruta | Función |
| --- | --- |
| `src/` | Interfaz React en TypeScript. Nueva actuación (`/`), Mis registros (`/mis-registros`) y Dashboard (`/dashboard`). |
| `src/domain/` | Modelo, campos, catálogos, validación y exportación independientes de la interfaz y del almacenamiento. |
| `migrations/` | Migraciones SQL compatibles con D1. |
| `worker/index.ts` | Punto de entrada del Worker y ruta `/api/health`. |
| `wrangler.jsonc` | Configuración del Worker, prioridad de `/api` y `/api/*`, y fallback de la SPA para la navegación. |
| `vite.config.ts` | Configura la compilación del frontend en `dist/`, que Wrangler sirve como recursos estáticos. |
| `scripts/smoke.mjs` | Prueba HTTP local con Node.js. |
| `scripts/*.test.mjs` | Pruebas de dominio, CSV e integridad relacional. |

Cloudflare Workers sirve los archivos estáticos compilados desde el mismo origen que la API. Para verificar el empaquetado con Wrangler sin publicar, ejecuta `npm exec -- wrangler deploy --dry-run` después de compilar. El Worker devuelve un 404 JSON para las rutas de API desconocidas. La interfaz incluye estados iniciales para las tres secciones.

## Modelo y validación

- Cada actuación tiene un ID técnico global y una referencia al ID interno del agente. `snapshotAgent` toma del perfil el código ATD y la oficina que se conservarán en el registro histórico.
- Se propone una secuencia por agente que empieza en `REG-0001`. El número se guarda separado del ID técnico y es único para cada agente. Su asignación persistente se definirá en la fase de almacenamiento.
- El perfil contempla correo único y la fecha de verificación, código ATD único, oficina, rol, estado activo y fecha de creación. La verificación del correo se integrará con la futura autenticación.
- `actionFields` define los campos y su orden oficial. `getLocalActionDate` permite proponer la fecha de calendario local en formato `AAAA-MM-DD`, editable. Las respuestas categóricas se dejan inicialmente sin seleccionar. Nacionalidad e idioma están marcados para búsqueda y `Elegir` es un texto de ayuda.
- `validateAction` valida un borrador y devuelve los campos con errores. Los indicadores son obligatorios cuando hay un colectivo distinto de `No` o alguna barrera. El sistema operativo es obligatorio cuando se usa un dispositivo. La macro deja opcionales Trámite/s realizado/s y Resultado de la atención.
- El código postal es texto. Los minutos se representan como un número finito, admitiendo decimales y sin límites de negocio. El modelo `Action` usa un array para las barreras y `null` para los textos y la selección opcional sin valor.

## Exportación oficial

Los catálogos guardan un ID estable, una etiqueta y el valor oficial. Cada definición contiene el ID, el valor de exportación y, cuando difiere, la etiqueta visible. Conservan los sinónimos, el orden y la ortografía del Excel, incluido `Informátiva`. Los valores de exportación de Colectivo vulnerable llevan un espacio inicial salvo `No`. La última opción de Asistencia requerida también lleva un espacio inicial. La etiqueta `Multisensorial` se exporta como `multisensorial` al concatenar barreras.

`toOfficialRow` convierte una actuación válida en las 24 celdas oficiales, en el orden del Excel. El valor de Diversidad es `ninguna` si no hay barreras. Cuando las hay, se concatenan en el orden oficial. Los indicadores se exportan vacíos cuando el colectivo es `No` y no hay barreras.

`toOfficialCsv` prepara el CSV para Excel con configuración regional española. Usa UTF-8 con BOM, punto y coma como separador, coma decimal y finales de registro CRLF. Escapa comillas y admite saltos de línea dentro de las celdas. Antecede con un apóstrofo los textos que podrían interpretarse como fórmulas. Esta protección se aplica solo al CSV, y la fila oficial conserva sus valores originales. Al importar en Excel, configura **Código Postal** como texto para evitar que Excel elimine ceros iniciales.

## Esquema D1

`migrations/0001_initial.sql` define agentes, actuaciones y una tabla de relación para consultar cada barrera por separado. Los índices cubren filtros por fecha, agente, oficina histórica, colectivo, resultado y barrera. El esquema asegura unicidad e integridad referencial. El dominio TypeScript aplica los catálogos y las reglas condicionales.

Wrangler funciona sin un binding de base de datos. En la fase de persistencia, define un binding `DB` para este proyecto, genera sus tipos y aplica primero las migraciones en un entorno local con `npm exec -- wrangler d1 migrations apply DB --local`.

## Privacidad

Los indicadores de vulnerabilidad y los textos libres pueden contener información sensible. El uso con datos reales requiere autorización y revisión de privacidad. Usa datos sintéticos en desarrollo y pruebas, evita recopilar identificadores de ciudadanos y mantén estos valores fuera de los logs.
