import { XML } from 'bun'
import type { ItemDraft, PollResult, SourceAdapter } from '../source-adapter'
import type { FeedChannel } from '../../types/feed'
import { assertPublicUrl } from '../../validation'
import { decodeEntities, stripTags } from '../../sanitize'

const TIMEOUT_MS = 15_000
const MAX_FEED_BYTES = 5 * 1024 * 1024

/** Lee el body con tope: un feed hostil no puede agotar la memoria del proceso. */
async function readTextCapped(res: Response): Promise<string> {
  if (!res.body) return ''
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_FEED_BYTES) {
      await reader.cancel()
      throw new Error(`Feed demasiado grande (máximo ${MAX_FEED_BYTES} bytes)`)
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return new TextDecoder().decode(bytes)
}

const asArray = <T>(v: T | T[] | undefined): T[] => {
  if (v === undefined) return []
  return Array.isArray(v) ? v : [v]
}
const str = (v: unknown): string | undefined => (v === undefined || v === null || v === '' ? undefined : String(v))
const guidOf = (g: any): string | undefined => str(typeof g === 'object' && g !== null ? g['#text'] : g)
const toIso = (s?: string): string | undefined => {
  if (!s) return undefined
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

type MediaItem = { url: string; type: 'image' | 'video' }

const mediaType = (mime?: string, medium?: string): MediaItem['type'] | undefined => {
  if (mime?.startsWith('image/') || medium === 'image') return 'image'
  if (mime?.startsWith('video/') || medium === 'video') return 'video'
  return undefined
}

// Imágenes y vídeos del item: media:content (puede repetirse), media:thumbnail y enclosure. Sin duplicados.
const mediaOf = (i: any): MediaItem[] => {
  const found: MediaItem[] = []
  const add = (url: unknown, type: MediaItem['type'] | undefined) => {
    if (typeof url === 'string' && type && /^https?:\/\//.test(url) && !found.some((m) => m.url === url)) {
      found.push({ url, type })
    }
  }
  for (const m of asArray<any>(i['media:content'])) add(m?.['@url'], mediaType(m?.['@type'], m?.['@medium']))
  for (const m of asArray<any>(i['media:thumbnail'])) add(m?.['@url'], 'image')
  for (const e of asArray<any>(i.enclosure)) add(e?.['@url'], mediaType(e?.['@type']))
  return found
}

/** Normaliza los items de un RSS ya parseado. Sin guid ni link no hay id estable: el item se descarta. */
export const parseRssItems = (xml: any): ItemDraft[] =>
  asArray<any>(xml?.rss?.channel?.item).flatMap((i) => {
    const external_id = guidOf(i.guid) ?? str(i.link)
    if (!external_id) return []
    const title = str(i.title)
    const description = str(i.description)
    return [{
      external_id,
      url: str(i.link),
      title: title ? decodeEntities(title) : '(sin título)',
      excerpt: description ? stripTags(decodeEntities(description)) : null,
      content: str(i['content:encoded']),
      published_at: toIso(str(i.pubDate)),
      media: mediaOf(i),
    }]
  })

class RssSource implements SourceAdapter {
  async poll(channel: FeedChannel): Promise<PollResult> {
    // ponytail: validamos host literal antes de fetch; falta DNS y redirects (SSRF parcial, aceptado)
    const url = assertPublicUrl(channel.config.url)
    const headers: Record<string, string> = {}
    if (channel.etag) headers['If-None-Match'] = channel.etag
    if (channel.last_modified) headers['If-Modified-Since'] = channel.last_modified

    const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (res.status === 304) return { items: [], notModified: true }
    if (!res.ok) {
      // Cabeceras que suelen explicar un 403: quién responde y si es un desafío anti-bot.
      const hints: string[] = []
      for (const h of ['server', 'cf-mitigated']) {
        const v = res.headers.get(h)
        if (v) hints.push(`${h}: ${v}`)
      }
      throw new Error(`HTTP ${res.status}${hints.length ? ` (${hints.join(', ')})` : ''}`)
    }

    // ponytail: XML.parse no tipa la forma del RSS; tipar cuando se inspeccionen feeds reales
    const xml: any = XML.parse(await readTextCapped(res))
    if (!xml?.rss?.channel) throw new Error('RSS sin <channel>')

    return {
      items: parseRssItems(xml),
      validators: {
        etag: res.headers.get('etag') ?? undefined,
        last_modified: res.headers.get('last-modified') ?? undefined,
      },
    }
  }
}

export const RssAdapter = new RssSource()

/** Prueba una URL RSS sin guardarla: devuelve el título del feed y una muestra de títulos. */
export async function previewRss(rawUrl: string): Promise<{ title: string; items: { title: string; url?: string }[] }> {
  const url = assertPublicUrl(rawUrl)
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const xml: any = XML.parse(await readTextCapped(res))
  if (!xml?.rss?.channel) throw new Error('No se detectó un feed RSS válido')
  const title = str(xml.rss.channel.title) ?? ''
  const items = parseRssItems(xml).slice(0, 3).map((i) => ({ title: i.title ?? '(sin título)', url: i.url }))
  return { title, items }
}
