import type { BunRequest } from 'bun'
import { ClientResponseError } from 'pocketbase'
import type { FeedRepository } from '../database/feed-repository'
import { AppError } from '../errors'
import { getSources } from '../services/get-sources'
import { addSource } from '../services/add-source'
import { updateSource } from '../services/update-source'
import { addChannel } from '../services/add-channel'
import { updateChannel } from '../services/update-channel'
import { getInfoDetail, listInfo } from '../services/list-info'
import { setInfoState } from '../services/info-state'
import { deleteChannel, deleteSource } from '../services/delete-feed'
import { parseChannelInput, parseChannelPatch, parseInfoPatch, parseInfoQuery, parseSourceInput, parseSourcePatch, readJson } from '../validation'
import { onEvent } from '../events'
import { previewRss } from '../sources/rss'
import { pollChannel } from '../services/start-polling'
import { createPodcast, getPodcast, listPodcasts, removePodcast } from '../services/podcast'
// Convierte cualquier excepción en JSON { error: { code, message, details? } }; las internas se registran y no se detallan.
const withErrors = (handler: (req: BunRequest) => Promise<Response>) => async (req: BunRequest) => {
  try {
    return await handler(req)
  } catch (e) {
    if (e instanceof AppError) {
      return Response.json({ error: { code: e.code, message: e.message, details: e.details } }, { status: e.status })
    }
    if (e instanceof ClientResponseError && e.status >= 400) {
      return Response.json(e.response, { status: e.status })
    }
    console.error('[api]', req.method, new URL(req.url).pathname, e)
    return Response.json({ error: { code: 'internal', message: 'Error interno' } }, { status: 500 })
  }
}

export default (feedRepository: FeedRepository) => ({
  '/api/sources': {
    GET: withErrors(async () => {
      const sources = await getSources(feedRepository)
      return Response.json(sources)
    }),
    POST: withErrors(async (req) => {
      const source = parseSourceInput(await readJson(req))
      const ok = await addSource(feedRepository, source)
      return Response.json(ok)
    }),
  },
  '/api/sources/:id': {
    DELETE: withErrors(async (req) => {
      await deleteSource(feedRepository, req.params.id as string)
      return new Response(null, { status: 204 })
    }),
    PATCH: withErrors(async (req) => {
      const patch = parseSourcePatch(await readJson(req))
      const id = req.params.id as string
      const ok = await updateSource(feedRepository, id, patch)
      return Response.json(ok)
    })
  },
  '/api/sources/preview': {
    POST: withErrors(async (req) => {
      const body = await readJson(req) as { url?: unknown }
      if (typeof body?.url !== 'string' || !body.url.trim()) {
        throw new AppError(400, 'validation', 'url es obligatoria')
      }
      try {
        return Response.json(await previewRss(body.url.trim()))
      } catch (e) {
        if (e instanceof AppError) throw e
        throw new AppError(422, 'feed_invalid', e instanceof Error ? e.message : 'No se pudo leer el feed')
      }
    }),
  },
  '/api/sources/:id/retry': {
    POST: withErrors(async (req) => {
      const id = req.params.id as string
      const channels = (await feedRepository.getChannels()).filter((c) => c.source === id)
      let newItems = 0
      for (const ch of channels) newItems += (await pollChannel(feedRepository, ch)).length
      return Response.json({ checked: channels.length, newItems })
    }),
  },
  '/api/sources/:id/channels': {
    POST: withErrors(async (req) => {
      const channel = parseChannelInput(await readJson(req))
      const sourceId = req.params.id as string
      const ok = await addChannel(feedRepository, sourceId, channel)
      return Response.json(ok)
    })
  },
  '/api/channels/:id': {
    DELETE: withErrors(async (req) => {
      await deleteChannel(feedRepository, req.params.id as string)
      return new Response(null, { status: 204 })
    }),
    PATCH: withErrors(async (req) => {
      const patch = parseChannelPatch(await readJson(req))
      const id = req.params.id as string
      return Response.json(await updateChannel(feedRepository, id, patch))
    })
  },
  '/api/info': {
    GET: withErrors(async (req) => {
      const query = parseInfoQuery(new URL(req.url).searchParams)
      return Response.json(await listInfo(feedRepository, query))
    })
  },
  '/api/info/:id': {
    GET: withErrors(async (req) => Response.json(await getInfoDetail(feedRepository, req.params.id as string))),
    PATCH: withErrors(async (req) => {
      const state = parseInfoPatch(await readJson(req))
      const id = req.params.id as string
      return Response.json(await setInfoState(feedRepository, id, state))
    })
  },
  '/api/podcasts': {
    GET: withErrors(async () => Response.json(await listPodcasts(feedRepository))),
    // Síncrono a propósito: genera guion (LLM) y audio (TTS) en la misma petición.
    POST: withErrors(async () => Response.json(await createPodcast(feedRepository), { status: 201 })),
  },
  '/api/podcasts/:id': {
    GET: withErrors(async (req) => Response.json(await getPodcast(feedRepository, req.params.id as string))),
    DELETE: withErrors(async (req) => {
      await removePodcast(feedRepository, req.params.id as string)
      return new Response(null, { status: 204 })
    }),
  },
  '/api/events': {
    GET: (req: BunRequest) => {
      const encoder = new TextEncoder()
      let cleanup = () => {}

      const stream = new ReadableStream({
        start(controller) {
          // Cada evento se escribe con el formato SSE: "event:", "data:" y una línea vacía.
          const send = (event: string, data: unknown) =>
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))

          const unsubscribe = onEvent(send)

          // Ping: una línea que empieza por ":" es comentario; mantiene viva la conexión.
          const ping = setInterval(() => controller.enqueue(encoder.encode(': ping\n\n')), 25_000)

          cleanup = () => {
            unsubscribe() // deja de recibir eventos
            clearInterval(ping) // para el ping
          }

          // El navegador cerró la conexión: limpia para no acumular suscriptores muertos.
          req.signal.addEventListener('abort', () => {
            cleanup()
            try { controller.close() } catch { /* ya cerrado */ }
          })
        },
        cancel() {
          cleanup()
        },
      })

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      })
    },
  },
})
