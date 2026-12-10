# Registro de actuaciones ATD

Aplicación web para el registro y análisis de las actuaciones de los Agentes de Transformación Digital. Incluye un formulario local de demostración, una ruta de salud y el modelo para validar y exportar actuaciones.

## Requisitos

Usa Node.js 24 LTS (la versión recomendada figura en `.nvmrc`) y npm. Desde la raíz del repositorio:

```sh
npm ci
npm run dev
```

Abre `http://127.0.0.1:5173`. Vite compila la demostración en `dist-demo/` y Wrangler sirve sus archivos estáticos y la API desde el mismo origen. El flujo funciona sin una cuenta de Cloudflare. Después de editar el frontend, reinicia `npm run dev` para regenerar la demostración. Puedes comprobar el backend con este comando.

```sh
curl -fsS http://127.0.0.1:5173/api/health
```

La ruta responde con HTTP 200 y `{"status":"ok"}`. También admite `HEAD`.

## Formulario de demostración

En **Nueva actuación**, el código ATD y la oficina pertenecen a un perfil ficticio de solo lectura. El número de registro queda pendiente y la fecha se propone según el calendario local. Las respuestas categóricas empiezan sin seleccionar. Los buscadores de nacionalidad e idioma admiten mayúsculas y tildes indistintamente.

Introduce solo datos ficticios. El borrador vive en la memoria del formulario y se reinicia al recargar la página. **Guardar actuación** valida los campos y confirma que los datos no se han guardado. **Limpiar formulario** pide confirmación si se introdujeron datos y vuelve a proponer la fecha de hoy. Los valores que dejan de aplicar se borran, como los indicadores al quitar la última condición de vulnerabilidad o el sistema operativo al seleccionar **Ninguno**.

El selector de tema está disponible en la navegación de escritorio y móvil. La aplicación sigue la preferencia del sistema hasta que se elige un tema. La elección se guarda como `atd-theme` en `localStorage`.

Los minutos admiten coma o punto decimal. El sufijo «min.» solo se muestra junto al control. Los campos con límite muestran su contador, y el código postal conserva sus ceros iniciales. Cuando se elige **Ninguno** como dispositivo, el sistema operativo aparece deshabilitado y se normaliza a `null`. La validación provisional admite el número de registro pendiente. La validación oficial sigue exigiéndolo.

En **Trámite/s realizado/s**, agrega cada texto con **Validar** o Enter. La lista conserva el orden de entrada y permite quitar trámites individualmente. Antes de validar la actuación, incorpora o borra cualquier texto pendiente. El campo sigue siendo opcional.

La compilación habitual en `dist/` deja el formulario pendiente de la habilitación del acceso de agentes. El perfil ficticio se incluye únicamente en el modo local de demostración.

## Compilación y pruebas

```sh
npm run check
npm test
npm run preview
```

`check` comprueba los tipos del frontend, del Worker y de la configuración de Vite, y genera la compilación habitual. `npm test` comprueba el dominio, el borrador del formulario, la exportación, SQLite, la preferencia visual y el contraste de la paleta. `preview` sirve la compilación habitual y el Worker en local en `http://127.0.0.1:4173`. Con ese servidor activo, ejecuta la prueba HTTP desde otra terminal.

```sh
npm run test:smoke
```

La prueba comprueba las rutas de la interfaz, la entrega de JavaScript y las respuestas de la API. Para probar el servidor de desarrollo, ejecuta `npm run test:smoke -- http://127.0.0.1:5173`.

## Estructura

| Ruta | Función |
| --- | --- |
| `src/` | Interfaz React en TypeScript. Nueva actuación (`/`), Mis registros (`/mis-registros`) y Dashboard (`/dashboard`). |
| `src/domain/` | Modelo, campos, catálogos, validación y exportación independientes de la interfaz y del almacenamiento. |
| `src/form/` | Formulario, controles de búsqueda y adaptación del borrador a las reglas de dominio. |
| `migrations/` | Migraciones SQL compatibles con D1. |
| `worker/index.ts` | Punto de entrada del Worker y ruta `/api/health`. |
| `wrangler.jsonc` | Configuración del Worker, prioridad de `/api` y `/api/*`, y fallback de la SPA para la navegación. |
| `vite.config.ts` | Configura las compilaciones habitual (`dist/`) y de demostración (`dist-demo/`). |
| `scripts/smoke.mjs` | Prueba HTTP local con Node.js. |
| `scripts/*.test.mjs` | Pruebas del borrador, dominio, CSV e integridad relacional. |

Cloudflare Workers sirve los archivos estáticos compilados desde el mismo origen que la API. Para verificar el empaquetado con Wrangler sin publicar, ejecuta `npm exec -- wrangler deploy --dry-run` después de compilar. El Worker devuelve un 404 JSON para las rutas de API desconocidas. Mis registros y Dashboard conservan sus estados provisionales.

## Modelo y validación

- Cada actuación tiene un ID técnico global y una referencia al ID interno del agente. `snapshotAgent` toma del perfil el código ATD y la oficina que se conservarán en el registro histórico.
- Se propone una secuencia por agente que empieza en `REG-0001`. El número se guarda separado del ID técnico y es único para cada agente. Su asignación persistente se definirá en la fase de almacenamiento.
- El perfil contempla correo único y la fecha de verificación, código ATD único, oficina, rol, estado activo y fecha de creación. La verificación del correo se integrará con la futura autenticación.
- `actionFields` define los campos y su orden oficial. `getLocalActionDate` permite proponer la fecha de calendario local en formato `AAAA-MM-DD`, editable. Las respuestas categóricas se dejan inicialmente sin seleccionar. Nacionalidad e idioma están marcados para búsqueda y `Elegir` es un texto de ayuda.
- `validateAction` valida un borrador y devuelve los campos con errores. Los indicadores son obligatorios cuando hay un colectivo distinto de `No` o alguna barrera. El sistema operativo es obligatorio cuando se usa un dispositivo. La macro deja opcionales Trámite/s realizado/s y Resultado de la atención.
- El código postal es texto. Los minutos se representan como un número finito, admitiendo decimales y sin límites de negocio. El modelo `Action` usa arrays para las barreras y los trámites, y `null` para los demás textos y la selección opcional sin valor.
- Los límites se definen en `actionFields` y los aplica también el dominio. El límite de 150 caracteres se aplica a cada trámite individual.

## Exportación oficial

Los catálogos guardan un ID estable, una etiqueta y el valor oficial. Cada definición contiene el ID, el valor de exportación y, cuando difiere, la etiqueta visible. Conservan los sinónimos, el orden y la ortografía del Excel, incluido `Informátiva`. Los valores de exportación de Colectivo vulnerable llevan un espacio inicial salvo `No`. La última opción de Asistencia requerida también lleva un espacio inicial. La etiqueta `Multisensorial` se exporta como `multisensorial` al concatenar barreras.

`toOfficialRow` convierte una actuación válida en las 24 celdas oficiales, en el orden del Excel. **Barrera funcional** es la etiqueta en pantalla de la columna oficial **Diversidad**. Su valor es `ninguna` si no hay barreras. Cuando las hay, se concatenan en el orden oficial. Los indicadores se exportan vacíos cuando el colectivo es `No` y no hay barreras. Los trámites se unen con saltos de línea en una única celda.

`toOfficialCsv` prepara el CSV para Excel con configuración regional española. Usa UTF-8 con BOM, punto y coma como separador, coma decimal y finales de registro CRLF. Escapa comillas y admite saltos de línea dentro de las celdas. Antecede con un apóstrofo los textos que podrían interpretarse como fórmulas. Esta protección se aplica solo al CSV, y la fila oficial conserva sus valores originales. Al importar en Excel, configura **Código Postal** como texto para evitar que Excel elimine ceros iniciales.

## Esquema D1

`migrations/0001_initial.sql` define agentes, actuaciones y una tabla de relación para consultar cada barrera por separado. Los índices cubren filtros por fecha, agente, oficina histórica, colectivo, resultado y barrera. El esquema asegura unicidad e integridad referencial. El dominio TypeScript aplica los catálogos y las reglas condicionales.

Para las futuras escrituras, `serializeProcedures` prepara el array JSON de trámites para la columna `procedures` de tipo `TEXT`. Una lista vacía se representa como `[]` en memoria y como el texto JSON `"[]"` en D1.

Wrangler funciona sin un binding de base de datos. En la fase de persistencia, define un binding `DB` para este proyecto, genera sus tipos y aplica primero las migraciones en un entorno local con `npm exec -- wrangler d1 migrations apply DB --local`.

## Privacidad

Los indicadores de vulnerabilidad y los textos libres pueden contener información sensible. El uso con datos reales requiere autorización y revisión de privacidad. Usa datos sintéticos en desarrollo y pruebas, evita recopilar identificadores de ciudadanos y mantén estos valores fuera de los logs.
