import { join } from 'node:path'
import { feedRepository } from './database/pocketbase'
import feedRoutes from './routes/feed'
import { startPolling } from './services/start-polling'
import { log } from './log'

const port = Number(process.env.PORT ?? 3100)
const dist = join(import.meta.dir, '../../web/dist')


Bun.serve({
  port,
  idleTimeout: 120 ,
  routes: {
    // HEALTH CHECK
    '/api/health': () => Response.json({ ok: true }),


    ...feedRoutes(feedRepository)
  },

  async fetch(req) {
    const { pathname } = new URL(req.url)

    // Una ruta /api/* que no existe responde 404 real, no index.html.
    if (pathname.startsWith('/api/')) {
      return Response.json({ error: { code: 'not_found', message: 'Ruta no encontrada' } }, { status: 404 })
    }

    const file = Bun.file(join(dist, pathname))
    if (pathname !== '/' && (await file.exists())) return new Response(file)

    return new Response(Bun.file(join(dist, 'index.html')))
  },
})

log('info', 'servidor escuchando', { port })
startPolling(feedRepository)
