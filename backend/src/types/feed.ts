export type FeedChannelType = 'rss'

export interface RssFeedConfig {
  url: string
}

// Registros tal como los devuelve PocketBase (campos de feed_sources / feed_channels / feed_info).

export interface FeedSource {
  id: string
  name: string
  website_url: string
  enabled: boolean
  archived: boolean
  expand?: { feed_channels_via_source?: FeedChannel[] }
}

export interface FeedChannel {
  id: string
  source: string
  name: string
  type: FeedChannelType
  config: RssFeedConfig
  enabled: boolean
  archived: boolean
  last_checked_at: string
  last_error: string
  etag: string
  last_modified: string
  feed_title: string
  feed_description: string
  language: string
  feed_last_build_at: string
  expand?: { source?: FeedSource }
}

export interface FeedInfo {
  id: string
  feed_channel: string
  external_id: string
  type: string
  url: string
  title: string
  excerpt: string
  content: string
  published_at: string
  read_at: string
  saved_at: string
  content_status: string
  created: string
  media?: unknown
}

/** Item normalizado desde un RSS, antes de guardarlo. */
export interface FeedInfoDraft {
  feed_channel: string
  external_id: string
  type?: string
  url?: string
  title?: string
  excerpt?: string | null
  content?: string
  published_at?: string
  content_status?: string
  media?: unknown
}

// Formas que devuelve la API (sin validadores HTTP ni objetos internos de PocketBase).

export interface ChannelView {
  id: string
  name: string
  type: FeedChannelType
  config: RssFeedConfig
  enabled: boolean
  archived: boolean
  last_checked_at: string
  last_error: string
  feed_title: string
  feed_description: string
  language: string
  feed_last_build_at: string
}

export interface SourceView {
  id: string
  name: string
  website_url: string
  enabled: boolean
  archived: boolean
  channels: ChannelView[]
}

export interface MediaItem {
  url: string
  type: 'image' | 'video'
}

export interface ItemView {
  id: string
  title: string
  url: string
  excerpt: string
  type: string
  published_at: string
  read_at: string
  saved_at: string
  channel: { id: string; name: string }
  source: { id: string; name: string }
  media: MediaItem[]
}

/** Detalle de un item (GET /api/info/:id): la lista más el contenido. */
export interface InfoDetail extends ItemView {
  content: string
}

export interface InfoPage {
  items: ItemView[]
  page: number
  perPage: number
  totalItems: number
}

/** Episodio de podcast tal como lo devuelve PocketBase (colección podcasts). */
export interface PodcastRecord {
  id: string
  title: string
  status: string // processing | done | error
  script?: unknown
  credits?: unknown
  audio_key: string
  tts_job_id: string
  news_count: number
  generated_at?: string
  created?: string
  updated?: string
}

/** Parámetros de GET /api/info ya validados. */
export interface InfoQuery {
  page: number
  perPage: number
  unread: boolean
  saved: boolean
  archived: boolean
  source?: string
  channel?: string
  type?: string
  q?: string
}
