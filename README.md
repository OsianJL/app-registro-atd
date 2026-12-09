# Registro de actuaciones ATD

Aplicación web para el registro y análisis de las actuaciones de los Agentes de Transformación Digital. Esta primera versión contiene la navegación base y una ruta de salud del backend.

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
npm run preview
```

`check` comprueba los tipos del frontend, del Worker y de la configuración de Vite, y genera la compilación. `preview` sirve esa compilación y el Worker en local en `http://127.0.0.1:4173`. Con ese servidor activo, desde otra terminal:

```sh
npm run test:smoke
```

La prueba comprueba las rutas de la interfaz, la entrega de JavaScript y las respuestas de la API. Para probar el servidor de desarrollo, ejecuta `npm run test:smoke -- http://127.0.0.1:5173`.

## Estructura

| Ruta | Función |
| --- | --- |
| `src/` | Interfaz React en TypeScript. Nueva actuación (`/`), Mis registros (`/mis-registros`) y Dashboard (`/dashboard`). |
| `worker/index.ts` | Punto de entrada del Worker y ruta `/api/health`. |
| `wrangler.jsonc` | Configuración del Worker, prioridad de `/api` y `/api/*`, y fallback de la SPA para la navegación. |
| `vite.config.ts` | Configura la compilación del frontend en `dist/`, que Wrangler sirve como recursos estáticos. |
| `scripts/smoke.mjs` | Prueba HTTP local con Node.js. |

Cloudflare Workers sirve los archivos estáticos compilados desde el mismo origen que la API. Para verificar el empaquetado con Wrangler sin publicar, ejecuta `npm exec -- wrangler deploy --dry-run` después de compilar. El Worker devuelve un 404 JSON para las rutas de API desconocidas. La interfaz incluye estados iniciales para las tres secciones.

## D1 en una fase posterior

Cuando exista un modelo de datos, define un binding `DB` de tipo D1 en Wrangler para este proyecto, genera los tipos del entorno y guarda las migraciones SQL en `migrations/`. Prueba primero las migraciones en D1 local con `npm exec -- wrangler d1 migrations apply DB --local`. La configuración actual funciona sin ese binding.
