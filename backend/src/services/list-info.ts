import type { FeedRepository, FeedInfoRecord } from '../database/feed-repository'
import type { InfoDetail, InfoPage, InfoQuery, ItemView, MediaItem } from '../types/feed'
import { sanitizeHtml } from '../sanitize'

// content no va en la lista: pesa mucho y tendrá su propio endpoint de detalle.
export const toItemView = (r: FeedInfoRecord): ItemView => {
  const ch = r.expand?.feed_channel
  return {
    id: r.id,
    title: r.title,
    url: r.url,
    excerpt: r.excerpt,
    type: r.type,
    published_at: r.published_at,
    read_at: r.read_at,
    saved_at: r.saved_at,
    media: Array.isArray(r.media) ? (r.media as MediaItem[]) : [],
    channel: { id: ch?.id ?? r.feed_channel, name: ch?.name ?? '' },
    source: { id: ch?.expand?.source?.id ?? '', name: ch?.expand?.source?.name ?? '' },
  }
}

export const listInfo = async (feedRepository: FeedRepository, query: InfoQuery): Promise<InfoPage> => {
  const res = await feedRepository.listInfo(query)
  return {
    items: res.items.map(toItemView),
    page: res.page,
    perPage: res.perPage,
    totalItems: res.totalItems,
  }
}

// Detalle: la lista más el contenido completo que la lista no trae.
export const getInfoDetail = async (feedRepository: FeedRepository, id: string): Promise<InfoDetail> => {
  const r = await feedRepository.getInfo(id)
  return { ...toItemView(r), content: await sanitizeHtml(r.content ?? '') }
}
