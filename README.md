# Registro de actuaciones ATD

Aplicación web para el registro y análisis de las actuaciones de los Agentes de Transformación Digital. Incluye el flujo de perfiles y permisos, un formulario de demostración y el modelo para validar y exportar actuaciones.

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

La ruta responde con HTTP 200 y `{"status":"ok"}`. También admite `HEAD`. El Worker de producción exige una sesión de Access para esta ruta y puede responder sin D1.

## Formulario de demostración

En la demostración de **Nueva actuación**, el código ATD y la oficina pertenecen a un perfil ficticio de solo lectura. El flujo autenticado los toma del perfil activo. El número de registro queda pendiente y la fecha se propone según el calendario local. Las respuestas categóricas empiezan sin seleccionar. Los buscadores de nacionalidad e idioma admiten mayúsculas y tildes indistintamente.

Introduce solo datos ficticios. El borrador vive en la memoria del formulario y se reinicia al recargar la página. **Guardar actuación** valida los campos y confirma que los datos no se han guardado. **Limpiar formulario** pide confirmación si se introdujeron datos y vuelve a proponer la fecha de hoy. Los valores que dejan de aplicar se borran, como los indicadores al quitar la última condición de vulnerabilidad o el sistema operativo al seleccionar **Ninguno**.

El selector de tema está disponible en la navegación de escritorio y móvil. La aplicación sigue la preferencia del sistema hasta que se elige un tema. La elección se guarda como `atd-theme` en `localStorage`.

Los minutos admiten coma o punto decimal. El sufijo «min.» solo se muestra junto al control. Los campos con límite muestran su contador, y el código postal conserva sus ceros iniciales. Cuando se elige **Ninguno** como dispositivo, el sistema operativo aparece deshabilitado y se normaliza a `null`. La validación provisional admite el número de registro pendiente. La validación oficial sigue exigiéndolo.

En **Trámite/s realizado/s**, agrega cada texto con **Validar** o Enter. La lista conserva el orden de entrada y permite quitar trámites individualmente. Antes de validar la actuación, incorpora o borra cualquier texto pendiente. El campo sigue siendo opcional.

El perfil ficticio del formulario se incluye únicamente en `dist-demo/`. La compilación habitual en `dist/` consulta la sesión y exige un perfil activo para mostrar el formulario.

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
npm run db:migrate:local
npm run preview
```

`check` comprueba los tipos y genera la compilación habitual. `npm test` comprueba los JWT de Access con claves de prueba, los catálogos, el dominio y el borrador, la exportación, SQLite y ambos temas. `test:profiles` arranca un Worker y una D1 local aislada para probar altas, concurrencia y permisos. `preview` sirve la compilación habitual con el Worker local en `http://127.0.0.1:4173`, donde puedes completar perfiles ficticios. Con ese servidor activo, ejecuta la prueba HTTP desde otra terminal.

```sh
npm run test:smoke
```

La prueba comprueba las rutas de la interfaz, la entrega de JavaScript y las respuestas de la API. Para probar el servidor de desarrollo, ejecuta `npm run test:smoke -- http://127.0.0.1:5173`.

## Estructura

| Ruta | Función |
| --- | --- |
| `src/` | Interfaz React en TypeScript. Nueva actuación (`/`), Mis registros (`/mis-registros`) y Dashboard (`/dashboard`). |
| `src/domain/` | Modelo, campos, catálogos, validación y exportación independientes de la interfaz y del almacenamiento. |
| `src/auth/` | Sesión, alta y gestión de perfiles. |
| `src/form/` | Formulario, controles de búsqueda y adaptación del borrador a las reglas de dominio. |
| `migrations/` | Migraciones SQL compatibles con D1. |
| `worker/` | Validación de JWT, permisos, API y acceso preparado a D1. |
| `wrangler.jsonc` | Worker de producción y binding D1 de Registro ATD. Verifica Access antes de servir archivos estáticos o la API. |
| `wrangler.local.jsonc` | Entrada de pruebas y D1 emulada en loopback. |
| `vite.config.ts` | Configura las compilaciones habitual (`dist/`) y de demostración (`dist-demo/`). |
| `scripts/smoke.mjs` | Prueba HTTP local con Node.js. |
| `scripts/*.test.mjs` | Pruebas de JWT, perfiles, borrador, dominio, CSV, SQLite y tema. Incluye una comprobación de que la interfaz no invoca las ventanas nativas de alerta, confirmación ni solicitud de texto. |

Cloudflare Workers sirve los archivos estáticos compilados desde el mismo origen que la API. Para verificar el empaquetado con Wrangler sin publicar, ejecuta `npm exec -- wrangler deploy --dry-run` después de compilar. El Worker devuelve un 404 JSON para las rutas de API desconocidas. Mis registros y Dashboard conservan sus estados provisionales.

## Modelo y validación

- Cada actuación tiene un ID técnico global y una referencia al ID interno del agente. `snapshotAgent` toma del perfil el código ATD y la oficina que se conservarán en el registro histórico.
- Se propone una secuencia por agente que empieza en `REG-0001`. El número se guarda separado del ID técnico y es único para cada agente. Su asignación persistente se definirá en la fase de almacenamiento.
- El perfil guarda el correo verificado, un código ATD único, el identificador y nombre de la oficina, el rol, el estado pendiente, activo o inactivo, y las fechas de alta y verificación. `src/domain/agents.ts` centraliza los 61 códigos y las 30 oficinas autorizadas. La exportación utiliza el nombre histórico de la oficina.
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

`wrangler.jsonc` declara el binding `DB` para la base existente `registro-atd-db` de la cuenta independiente **Registro ATD**, en jurisdicción `eu`. Las migraciones provienen de `./migrations`. El desarrollo y las pruebas siguen usando la D1 emulada de `wrangler.local.jsonc` con `--local`.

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

## Perfiles de prueba en local

`wrangler.local.jsonc` tiene una entrada de Worker separada (`local/worker.ts`) y una D1 emulada. El servidor de prueba escucha solo en loopback. Usa `agente@example.test` por defecto. Los clientes HTTP de prueba pueden elegir los actores sintéticos `agent`, `admin`, `other` y `concurrent` con `X-ATD-Local-Actor`. El Worker habitual no interpreta esa cabecera ni incluye el módulo de identidades locales.

Tras el alta ficticia de `agente@example.test`, puedes probar las funciones de administrador en esa D1 local. Ejecuta el siguiente comando desde el repositorio y vuelve a cargar la página.

```sh
npm exec -- wrangler d1 execute DB --local --config wrangler.local.jsonc \
  --command "UPDATE agents SET role='admin', approved=1, active=1 WHERE email='agente@example.test' AND role='agent' AND approved=0"
```

## Activación futura de Cloudflare Access

1. En un entorno autorizado del proyecto ATD, configura un Worker y un dominio propios. Usa la D1 de Registro ATD declarada con el binding `DB` y sigue los pasos de migración remota cuando se autoricen. El dominio se configura durante la activación del Worker.
2. En **Zero Trust → Integrations → Identity providers**, agrega **One-time PIN**. En **Workers & Pages → Worker → Access**, protege **All traffic** del Worker. En la aplicación Access resultante, selecciona OTP como método de inicio de sesión y define una política **Allow → Include → Emails** con las direcciones autorizadas. Mantén desactivadas las políticas de bypass y de acceso general. [Protección de Workers con Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) · [Configuración de One-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)
3. Configura `ACCESS_TEAM_DOMAIN` con el hostname `<equipo>.cloudflareaccess.com` y `ACCESS_AUD` con el **Application Audience (AUD) Tag** de esa aplicación. El Worker verifica `Cf-Access-Jwt-Assertion` con las claves del equipo. Comprueba firma RS256, emisor, audiencia, vigencia y tipo de token, y recupera el email del JWT verificado. El botón de cierre de sesión utiliza `/cdn-cgi/access/logout`. [Validación de JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) · [Cierre de sesión](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/#log-out)
4. Protege el host completo, incluidos `/api`, los archivos estáticos y las rutas de navegación. Revisa aplicaciones Access por hostname o ruta más específica, ya que tienen precedencia sobre la política del Worker. Mantén `workers_dev: false`, `preview_urls: false` y los builds y dominios de preview desactivados, incluidos alias y URLs de despliegues individuales. Audita todos los dominios, subdominios y rutas del Worker. Verifica desde una sesión anónima que todos los accesos alternativos estén cerrados. [Jerarquía de Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/#understand-access-hierarchy) · [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) · [Previews](https://developers.cloudflare.com/workers/previews/custom-domains/)
5. Para el primer administrador, verifica con el propietario cuál de los emails autorizados debe administrarlo. Esa persona inicia sesión por OTP y completa su perfil. El propietario revisa el alta pendiente y, desde una consola D1 de confianza, ejecuta la actualización siguiente sustituyendo el marcador por el email verificado que figura en ese perfil. Comprueba que se actualiza **una sola fila**. La aplicación no ofrece cambios de rol. Mantén este procedimiento reservado a propietarios con acceso a D1.

```sql
UPDATE agents
SET role = 'admin', approved = 1, active = 1
WHERE email = '<email-verificado>' AND role = 'agent' AND approved = 0
RETURNING id, role, approved, active;
```

Cloudflare Zero Trust Free admite hasta **50 usuarios por cuenta**. La identidad ocupa un asiento cuando se autentica, incluso si su perfil ATD está pendiente. Los 61 códigos del catálogo son independientes del cupo de Access. [Límite del plan gratuito](https://github.com/cloudflare/cloudflare-docs/blob/9849621b82009740ec8458ee720b6e94f949b787/src/content/changelog/billing/2026-11-25-activate-pay-as-you-go-cli-mcp.mdx#L17) · [Gestión de asientos](https://developers.cloudflare.com/cloudflare-one/team-and-resources/users/seat-management/)
