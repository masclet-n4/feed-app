# BASE_PLAN — Feed app

Plan inicial de desarrollo. Resume las decisiones confirmadas y separa lo que queda deliberadamente abierto. Si una decisión abierta cambia al inspeccionar feeds reales, se actualiza este documento antes de codificar esa parte.

## Objetivo del MVP

Una aplicación personal para reunir contenido RSS en una bandeja y leerlo desde móvil o escritorio. El flujo inicial es:

**añadir fuente → backend consulta → guarda elementos nuevos → bandeja los muestra → abrir/leer/guardar**

El MVP incluye fuentes RSS, gestión de fuentes, listado de elementos, estado leído/guardado y avisos en tiempo real. No incluye X/Twitter, YouTube u otros adaptadores, resúmenes IA, podcast, *wrapped*, archivo Parquet/RustFS ni borrado automático.

## Decisiones confirmadas

- Backend en **Bun + TypeScript**; frontend futuro en **Svelte + Vite**.
- PocketBase es la base de datos. **Solo el backend accede a PocketBase**; el navegador nunca recibe credenciales ni llama a su API.
- Un único servicio/proceso Bun sirve la API HTTP, el polling RSS, SSE y el `dist` del frontend.
- Polling RSS cada **5 minutos**. Usar `ETag` y `Last-Modified` cuando el servidor del feed los admita.
- La app se protege con **Authelia dentro de la VPN**, que debe cubrir frontend, API y SSE.
- Al archivar una fuente, se conservan los elementos que ya recogió.
- La política de marcar como leído al abrir un elemento queda sin decidir.
- Un medio (`feed_sources`) puede tener varios feeds/canales (`feed_channels`); cada noticia apunta al canal del que llegó.
- El contenido concreto que se guarda queda abierto hasta inspeccionar varios feeds reales.
- Esta jerarquía ya está aplicada en PocketBase Pro: existen los medios ABC y El País, con un canal Portada para cada uno. `feed_info` tiene registros de ejecuciones anteriores, guardados con la jerarquía previa; no se ha decidido limpiarlos.

## Arquitectura

```text
Navegador (Svelte)
  ├── HTTP /api/* ─────> Backend Bun ─────> PocketBase
  └── SSE /api/events ─> Backend Bun

Backend Bun ── polling cada 5 min ──> fuentes RSS
Backend Bun ── sirve el dist de Svelte en producción
```

PocketBase sigue siendo la fuente de verdad. Una noticia se escribe en PocketBase antes de notificarla por SSE. SSE solo avisa que hay cambios; el navegador obtiene el registro mediante la API Bun. Al abrir o reconectar SSE, la aplicación vuelve a consultar la API, así no depende de recuperar eventos perdidos.

En desarrollo, Vite puede servir la web y reenviar `/api` al backend. En producción, API, SSE y archivos de Svelte comparten el mismo origen. El puerto de Bun y PocketBase no deben quedar accesibles evitando el proxy Authelia.

## Contrato de datos

La jerarquía distingue el medio de sus feeds concretos. Los metadatos de contenido que dependen de lo que ofrezcan los RSS se cierran tras inspeccionar feeds reales.

### `feed_sources` — medio o agrupación

Una fila por periódico/sitio/editor, por ejemplo `ABC` o `El País`. No contiene la URL que consulta el poller.

| Campo | Uso |
|---|---|
| `name` | Nombre del medio mostrado en la app |
| `website_url` | Web principal, opcional |
| `enabled` | Pausa o activa todos sus canales |
| `archived` | Oculta el medio sin borrar sus canales ni noticias |

### `feed_channels` — feed RSS consultable

Una fila por URL RSS; cada canal pertenece a una fuente. Por ejemplo, `ABC → Portada` y `ABC → Deportes`.

| Campo | Uso |
|---|---|
| `source` | Relación con `feed_sources` |
| `name` | Nombre del canal, por ejemplo `Portada` |
| `type` | Adaptador; `rss` en el MVP |
| `config` | Configuración del adaptador; para RSS contiene `url` |
| `enabled`, `archived` | Activación/pausa y ocultación individual del canal |
| `last_checked_at`, `last_error` | Estado de polling del canal |
| `etag`, `last_modified` | Validadores HTTP, opcionales y persistidos entre reinicios |

El intervalo inicial es común (5 minutos), no configurable por fuente ni canal. Los campos opcionales `feed_title`, `feed_description`, `language` y `feed_last_build_at` ya existen en PocketBase y se rellenaron con los metadatos observados en los feeds de prueba. `feed_last_build_at` refleja lo que publica el medio; no sustituye a `last_checked_at`, que registra la consulta del backend.

### `feed_info` — elemento recogido

Una fila por item, relacionada con el canal RSS que lo entregó:

- Campos estables: `feed_channel`, `external_id`, `url`, `title`, `published_at`, `created`, `read_at`, `saved_at`.
- `external_id` usa el ID/GUID del feed; si no existe, la URL normalizada. Índice único por `(feed_channel, external_id)`.
- `type`, `excerpt`, `content` y `content_status` se concretarán tras revisar feeds. No extraer el contenido de la página original en la primera etapa.
- `media` es un campo JSON opcional para adjuntos del item. Está añadido en PocketBase; su forma normalizada y qué propiedades conservar (por ejemplo, `url`, tipo, dimensiones, título, descripción o crédito) quedan pendientes de comparar varios feeds.
- No fusionar artículos de fuentes/canales distintos aunque sean similares.

`read_at` y `saved_at` son fechas opcionales. La política de marcar leído al abrir sigue pendiente; el backend permitirá modificar estos estados.

## API del backend

Rutas iniciales; el formato de los registros devueltos será JSON normalizado y no incluirá credenciales ni objetos administrativos de PocketBase. Hoy `POST` devuelve el registro crudo de PocketBase (con `collectionId`, etc.): pendiente normalizar.

Errores propios: `{ "error": { "code", "message", "details"? } }`. Los errores de PocketBase conservan el status y el body originales; el cliente los muestra sin traducir. En errores de guardado del polling, `last_error` conserva el body JSON original de PocketBase.

| Método y ruta | Función |
|---|---|
| `GET /api/sources` | Listar medios con sus canales | DONE v1 (con `id`s y estado de canal)
| `POST /api/sources` | Crear un medio | DONE v1
| `PATCH /api/sources/:id` | Editar, activar/pausar o archivar un medio | DONE v1 (`enabled` dejó de ser obligatorio en PocketBase; antes `false` se rechazaba)
| `POST /api/sources/:id/channels` | Añadir **un** canal RSS por petición | DONE v1 (409 si la URL ya existe en otro canal)
| `PATCH /api/channels/:id` | Editar, activar/pausar o archivar un canal | DONE v1 (sin cambiar la URL)
| `GET /api/info` | Listar elementos recientes con filtros de bandeja | DONE v1 (oculta archivados por defecto; paginación por offset)
| `PATCH /api/info/:id` | Cambiar `read_at` y/o `saved_at` | DONE v1 (body `{ read?, saved? }` booleanos; el servidor pone la fecha)
| `POST /api/info/read-all` | (eliminado: se marca cada item con `PATCH /api/info/:id`)
| `GET /api/events` | Mantener abierta la conexión SSE |

`GET /api/info` ordena primero lo más reciente y tendrá paginación para no cargar el histórico entero. Los filtros iniciales incluyen estado, medio, canal, tipo y búsqueda sencilla. Parámetros y límites exactos se fijan al implementar esta ruta.

SSE emite un evento como `info.created` después de insertar cada elemento nuevo. El payload solo necesita identificar el cambio; el cliente vuelve a consultar `GET /api/info`. El navegador usa `EventSource`, que reconecta automáticamente. Las acciones del usuario siguen usando HTTP, no SSE.

## Ciclo de polling

1. Al iniciar, el backend carga canales activos de fuentes activas y realiza una comprobación inicial.
2. Repite el ciclo cada cinco minutos y vuelve a leer las fuentes/canales activos de PocketBase.
3. Consulta cada canal con `ETag`/`Last-Modified` si existen.
4. Normaliza cada elemento con los campos que se acuerden tras la inspección.
5. Inserta elementos nuevos con deduplicación por canal.
6. Actualiza `last_checked_at`, errores y validadores HTTP del canal.
7. Solo después de que la escritura se confirme, emite el evento SSE.

Un error de una fuente no debe detener las demás. No ejecutar ciclos solapados ni reintentar en bucle rápido. No se implementa WebSub en el MVP.

## Seguridad

- Authelia protege el sitio completo, incluidas rutas `/api/*` y la conexión `/api/events`.
- El servicio Bun y PocketBase solo son accesibles desde la red privada/proxy; no se debe confiar en Authelia si existe una ruta directa que lo omita.
- Las URLs de feeds son entrada no confiable. Validar que sean HTTP(S), bloquear loopback, redes privadas y direcciones link-local, y volver a validar redirects para evitar SSRF.
- Credenciales administrativas de PocketBase solo en variables/configuración del backend.
- No servir HTML RSS sin sanearlo. El formato de contenido (texto/HTML/otros) se decide al inspeccionar las fuentes.

## Estructura inicial sugerida

```text
backend/   # Bun: API, polling, SSE y dist estático
frontend/  # Svelte + Vite
```

No crear un paquete de contratos compartido hasta que haya una necesidad real de compartir tipos. No añadir Redis, cola, broker ni framework HTTP para el MVP.

## Pasos de desarrollo

1. **Inspeccionar feeds:** reunir algunos feeds RSS reales representativos (por ejemplo, prensa y radio), revisar qué campos y formatos traen y cerrar el mapeo de `feed_info`.
2. Adaptar el repositorio PocketBase y el backend al modelo ya aplicado: fuentes padre, canales RSS y noticias relacionadas con `feed_channel`.
3. Probar lecturas/escrituras del backend y el endpoint de salud; después implementar la gestión de medios y canales desde la API.
5. Implementar polling, validadores condicionales, normalización, deduplicación y estado de error. Dejar una prueba pequeña que falle ante duplicados o errores de normalización.
6. Implementar API de elementos, filtros/paginación y cambios leído/guardado.
7. Implementar SSE y comprobar que el evento solo sale tras persistir. Verificar reconexión y recarga por API.
8. Añadir Svelte, conectar la API y SSE, y hacer que Bun sirva el `dist` de producción.
9. Verificar el recorrido completo detrás de Authelia en la VPN.

## Criterios de terminado del backend MVP

- Añadir un medio y uno o más canales RSS desde la API.
- Un medio o canal desactivado/archivado deja de consultarse; archivar no borra elementos existentes.
- Un mismo elemento no se inserta dos veces al volver a consultar el feed.
- Un error de feed queda registrado y no detiene otros feeds.
- Tras guardar un elemento nuevo, el cliente conectado recibe SSE; al reconectar, el cliente recupera el estado mediante la API.
- El navegador se comunica solo con Bun; Bun sirve el frontend y es el único cliente de PocketBase.
- Authelia protege frontend, API y SSE; no hay acceso directo público a los puertos internos.

## Decisiones que siguen abiertas

1. Campos y tratamiento del contenido RSS: se decide después de inspeccionar feeds reales. No fijar ahora cómo marcar un elemento como completo/parcial o manejar adjuntos.
2. Si al abrir un elemento se marca automáticamente como leído: deliberadamente no fijado todavía.
3. Política de conservación/archivo histórico y alcance del futuro *wrapped*: fuera del MVP; por ahora no borrar automáticamente.
