import { ClientResponseError } from 'pocketbase'
import type { ChannelStatus, FeedRepository } from '../database/feed-repository'
import type { FeedChannel, FeedChannelType } from '../types/feed'
import type { SourceAdapter } from '../sources/source-adapter'
import { RssAdapter } from '../sources/rss'
import { emitEvent } from '../events'
import { log } from '../log'

const ADAPTER_MAP = {
  rss: RssAdapter,
} satisfies Record<FeedChannelType, SourceAdapter>

const INTERVAL_MS = 5 * 60 * 1000
const MAX_ERROR_LEN = 500

const errorText = (e: unknown) => e instanceof ClientResponseError
  ? JSON.stringify(e.response)
  : (e instanceof Error ? e.message : String(e)).slice(0, MAX_ERROR_LEN)

/** Consulta un canal. Nunca lanza: el error queda en last_error y el resto de canales sigue. */
export async function pollChannel(repo: FeedRepository, channel: FeedChannel, adapter?: SourceAdapter): Promise<string[]> {
  const status: ChannelStatus = { last_checked_at: new Date().toISOString(), last_error: '' }
  const newIds: string[] = []
  const where = { source: channel.expand?.source?.name, channel: channel.name }
  try {
    const result = await (adapter ?? ADAPTER_MAP[channel.type]).poll(channel)
    const known = await repo.getExternalIds(channel.id, new Date(Date.now() - 30 * 24 * 3600_000).toISOString().replace('T', ' ').slice(0, 19))
    const seen = new Set<string>()
    let failed = 0
    let firstSaveError = ''
    for (const item of result.items) {
      if (known.has(item.external_id) || seen.has(item.external_id)) continue
      seen.add(item.external_id)
      try {
        const saved = await repo.saveInfo({ ...item, feed_channel: channel.id })
        newIds.push(saved.id)
        emitEvent('info.created', {id: saved.id})
      } catch (e) {
        failed++
        const error = errorText(e)
        firstSaveError ||= error
        log('error', 'item no guardado', { ...where, external_id: item.external_id, error })
      }
    }
    if (failed) status.last_error = firstSaveError
    // Con algún item fallido no avanzamos validadores: el 304 de la próxima vez no reintentaría esos items.
    if (!failed) Object.assign(status, result.validators)
  } catch (e) {
    status.last_error = errorText(e)
    log('error', 'error consultando canal', { ...where, error: status.last_error })
  }
  try {
    await repo.updateChannelStatus(channel.id, status)
  } catch (e) {
    log('error', 'no se pudo guardar el estado del canal', { ...where, error: errorText(e) })
  }
  log('info', 'canal consultado', { ...where, nuevos: newIds.length })
  return newIds
}

/** Un ciclo: todos los canales activos, uno tras otro. Devuelve los ids de items nuevos (gancho para SSE). */
export const pollOnce = async (repo: FeedRepository): Promise<string[]> => {
  const started = Date.now()
  const channels = await repo.getChannels()
  log('info', 'ciclo iniciado', { canales: channels.length })
  const ids: string[] = []
  for (const channel of channels) ids.push(...await pollChannel(repo, channel))
  log('info', 'ciclo terminado', { canales: channels.length, nuevos: ids.length, ms: Date.now() - started })
  return ids
}

// Se reprograma al terminar el ciclo: nunca se solapan y un ciclo lento solo retrasa el siguiente.
const scheduleCycle = (repo: FeedRepository) => {
  pollOnce(repo)
    .catch((e) => log('error', 'ciclo de polling fallido', { error: errorText(e) }))
    .finally(() => setTimeout(() => scheduleCycle(repo), INTERVAL_MS))
}

export const startPolling = (repo: FeedRepository): void => {
  log('info', 'polling iniciado', { intervaloMin: INTERVAL_MS / 60_000 })
  scheduleCycle(repo)
}
