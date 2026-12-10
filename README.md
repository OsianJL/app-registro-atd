# Registro de actuaciones ATD

Demostración pública de portfolio sobre el registro de actuaciones de los Agentes de Transformación Digital. Usa solo datos ficticios.

## Inicio local

Usa Node.js 24 LTS (la versión recomendada figura en `.nvmrc`). Desde la raíz del repositorio:

```sh
npm ci
npm run dev
```

Abre `http://127.0.0.1:5173`. Vite compila la interfaz en `dist/` y Wrangler la sirve en modo local. Elige **Acceder como ATD** o **Acceder como administrador**. La demostración no requiere correo, contraseña, códigos ni servicios de autenticación.

- **ATD** puede abrir **Nueva actuación** y **Mis registros**.
- **Administrador** puede abrir también **Dashboard** y **Gestión de perfiles**, donde puede corregir y cambiar el estado de perfiles ficticios.
- **Cambiar de perfil**, en la barra lateral, vuelve al selector. El perfil, los borradores y los cambios de muestra viven en memoria y se descartan al cambiar de perfil o recargar.

## Alcance e aislamiento

El formulario valida las actuaciones sin guardarlas. **Mis registros** y **Dashboard** son vistas provisionales. La exportación se conserva en el dominio para pruebas de compatibilidad con las 24 columnas y todavía no está disponible en la interfaz.

`src/demo/profiles.ts` crea una copia independiente de los perfiles ficticios para cada visita. La interfaz de demostración utiliza esa copia en memoria y no llama a la API de perfiles ni a D1. Esta separación permite añadir más datos de muestra aislados en el futuro. La única preferencia que se guarda en `localStorage` es el tema (`atd-theme`).

El Worker sirve el HTML y los recursos estáticos públicamente. Las rutas `/api` y `/api/*`, incluida `/api/health`, siguen usando el control de acceso anterior. El Worker comprueba la identidad antes de acceder a D1 y exige el rol administrativo para gestionar perfiles reales. Una elección en la demostración no concede ningún permiso de backend. Una solicitud anónima a esa API recibe HTTP 401.

## Confirmaciones, notificaciones y avisos

Los componentes compartidos están en `src/components/ui/` y usan los colores de ambos temas. Reutilízalos en las pantallas nuevas.

| Componente | Uso |
| --- | --- |
| `ConfirmDialog` | Pasa `details` con `title`, `message`, `confirmLabel` y, si procede, `context`, `variant` o `busyLabel`. Usa `null` para cerrarlo. `onCancel` y `onConfirm` controlan la decisión. Marca `busy` durante una petición y muestra el motivo de un fallo con `error` para permitir reintentar o cancelar. |
| `ToastProvider` y `useToasts` | El proveedor ya envuelve la aplicación. Usa `notify({ variant: 'success', title: 'Cambios guardados correctamente' })` tras confirmar una operación. También admite las variantes `info`, `warning` y `error`, y una descripción. |
| `InlineNotice` | Usa `variant`, un `title` opcional y el mensaje como contenido cuando el aviso deba seguir visible. Usa `actions` para ofrecer una acción, como reintentar. |

El diálogo usa `showModal()` para aislar el foco. Empieza en **Cancelar**, admite Escape mientras está disponible y devuelve el foco al control de origen. Si ese control se desmonta o deshabilita, pasa al perfil correspondiente o al contenido principal. Las notificaciones informativas y de éxito se cierran tras cinco segundos de tiempo activo. El contador se pausa con el puntero o el foco dentro de la notificación. Los avisos importantes permanecen hasta que se cierran o resuelven.

## Compilación y pruebas

```sh
npm run check
npm test
npm run test:profiles
npm run preview
```

`npm run check` comprueba los tipos y compila la aplicación. `npm test` comprueba los perfiles ficticios, JWT, catálogos, borradores, exportación, SQLite y ambos temas. `npm run test:profiles` arranca Workers locales aislados para probar las rutas privadas y su separación del HTML público. Con `npm run preview` activo en `http://127.0.0.1:4173`, las pruebas HTTP se ejecutan desde otra terminal.

```sh
npm run test:smoke
```

La prueba comprueba la navegación directa, los recursos estáticos y el rechazo de solicitudes anónimas a la API. Para usar el servidor de desarrollo, ejecuta `npm run test:smoke -- http://127.0.0.1:5173`.

## Estructura

| Ruta | Función |
| --- | --- |
| `src/` | Interfaz React en TypeScript. Nueva actuación (`/`), Mis registros (`/mis-registros`) y Dashboard (`/dashboard`). |
| `src/domain/` | Modelo, campos, catálogos, validación y exportación independientes de la interfaz y del almacenamiento. |
| `src/demo/` | Conjuntos ficticios en memoria y gestión simulada de perfiles. |
| `src/form/` | Formulario, controles de búsqueda y adaptación del borrador a las reglas de dominio. |
| `migrations/` | Migraciones SQL compatibles con D1. |
| `worker/` | Validación de JWT, permisos, API y acceso preparado a D1. |
| `wrangler.jsonc` | Worker de producción y binding D1 de Registro ATD. Sirve recursos públicos y verifica Access antes de procesar la API privada. |
| `wrangler.local.jsonc` | Entrada de pruebas y D1 emulada en loopback. |
| `vite.config.ts` | Configura la compilación en `dist/`. |
| `scripts/smoke.mjs` | Prueba HTTP local con Node.js. |
| `scripts/*.test.mjs` | Pruebas de JWT, perfiles, borrador, dominio, CSV, SQLite y tema. Incluye una comprobación de que la interfaz no invoca las ventanas nativas de alerta, confirmación ni solicitud de texto. |

Cloudflare Workers sirve los archivos estáticos compilados desde el mismo origen que la API. Para verificar el empaquetado con Wrangler sin publicar, ejecuta `npm exec -- wrangler deploy --dry-run` después de compilar. La API devuelve un 404 JSON para rutas desconocidas tras autenticar la solicitud.

## Modelo y validación

- Cada actuación tiene un ID técnico global y una referencia al ID interno del agente. `snapshotAgent` toma del perfil el código ATD y la oficina que se conservarán en el registro histórico.
- Se propone una secuencia por agente que empieza en `REG-0001`. El número se guarda separado del ID técnico y es único para cada agente. Su asignación persistente se definirá en la fase de almacenamiento.
- El modelo privado de perfil guarda el correo verificado, un código ATD único, el identificador y nombre de la oficina, el rol, el estado pendiente, activo o inactivo, y las fechas de alta y verificación. `src/domain/agents.ts` centraliza los 61 códigos y las 30 oficinas autorizadas. La exportación utiliza el nombre histórico de la oficina.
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

`migrations/0002_agent_profiles.sql` añade el estado de aprobación y el ID de oficina. Conserva el estado de perfiles anteriores y los datos históricos de las actuaciones. Las escrituras de perfil usan consultas preparadas y la unicidad de D1 para resolver altas concurrentes. El Worker toma el correo autenticado del JWT. Las mutaciones requieren JSON y el origen exacto de la aplicación.

## D1 remota de Registro ATD

`wrangler.jsonc` declara el binding `DB` para la base existente `registro-atd-db` de la cuenta independiente **Registro ATD**, en jurisdicción `eu`. Las migraciones provienen de `./migrations`. El desarrollo arranca con `--local`. Las pruebas de perfiles privados usan la D1 emulada de `wrangler.local.jsonc`.

### Comprobación remota posterior

Cuando el administrador autorice el acceso remoto, utiliza una credencial autorizada de la cuenta Registro ATD. Desde la raíz del proyecto, consulta los metadatos de la base y comprueba la conexión con una consulta sin escrituras. Confirma que el identificador de la base y su jurisdicción coinciden con la configuración antes de aplicar migraciones. Verifica que la cuenta efectiva sea Registro ATD si el entorno ya proporciona `CLOUDFLARE_ACCOUNT_ID`. [Comandos D1](https://developers.cloudflare.com/d1/cli-commands/) · [Jurisdicción de D1](https://developers.cloudflare.com/d1/configuration/data-location/#restrict-database-to-a-jurisdiction)

```sh
npm exec -- wrangler d1 info DB --config wrangler.jsonc --json
npm exec -- wrangler d1 execute DB --config wrangler.jsonc --remote --command "SELECT 1 AS ok"
```

Si los permisos de análisis impiden completar `d1 info`, consulta el identificador y la jurisdicción en el panel de D1 de Registro ATD y ejecuta la consulta de comprobación.

### Aplicación de migraciones remotas

Ejecuta estos comandos solo cuando se autoricen las escrituras en la D1 remota. Wrangler puede inicializar la tabla de seguimiento `d1_migrations` al listar migraciones por primera vez. Revisa las pendientes antes de aplicar. [Migraciones de D1](https://developers.cloudflare.com/d1/reference/migrations/)

```sh
npm exec -- wrangler d1 migrations list DB --config wrangler.jsonc --remote
npm exec -- wrangler d1 migrations apply DB --config wrangler.jsonc --remote
```

Para futuras automatizaciones, utiliza un token de API **propiedad de la cuenta Registro ATD** con los permisos mínimos de D1 para cada operación. Inyéctalo como `CLOUDFLARE_API_TOKEN` desde el gestor de secretos del proyecto. El administrador entrante podrá gestionar y rotar el token desde la cuenta. Mantén las credenciales fuera del repositorio. [Tokens de API de cuenta](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/)

## Privacidad

Los indicadores de vulnerabilidad y los textos libres pueden contener información sensible. El uso con datos reales requiere autorización y revisión de privacidad. Usa datos sintéticos en desarrollo y pruebas, evita recopilar identificadores de ciudadanos y mantén estos valores fuera de los logs.

## Pruebas del flujo privado anterior

`wrangler.local.jsonc` y `local/worker.ts` quedan para las comprobaciones aisladas de la API anterior. Usan una D1 emulada y actores sintéticos solo en loopback. `npm run test:profiles` aplica las migraciones a una base temporal. La entrada pública del Worker desconoce estos actores y valida los JWT antes de consultar la D1 real.

La interfaz anterior de registro y acceso permanece en el historial de Git. La demostración pública no requiere configurar Zero Trust. La futura publicación debe mantener la comprobación de autenticación y permisos en la API privada.
