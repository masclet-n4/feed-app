// Formas que devuelve la API del backend. Copia manual: el plan no comparte paquete de contratos.

/** Item de la bandeja (GET /api/info). Sin contenido completo. */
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
  media: { url: string; type: 'image' | 'video' }[]
}

/** Respuesta paginada de GET /api/info. */
export interface InfoPage {
  items: ItemView[]
  page: number
  perPage: number
  totalItems: number
}

/** Parámetros de GET /api/info ya validables en el cliente. */
export interface InfoQuery {
  page?: number
  perPage?: number
  unread?: boolean
  saved?: boolean
  archived?: boolean
  source?: string
  channel?: string
  type?: string
  q?: string
}

/** Body de PATCH /api/info/:id. Al menos uno de los dos. */
export interface InfoPatch {
  read?: boolean
  saved?: boolean
}

/** Respuesta de PATCH /api/info/:id. Las fechas vienen vacías si se han borrado. */
export interface InfoState {
  id: string
  read_at: string
  saved_at: string
}

/** Canal RSS dentro de un medio (GET /api/sources). */
export interface ChannelView {
  id: string
  name: string
  type: 'rss'
  config: { url: string }
  enabled: boolean
  archived: boolean
  last_checked_at: string
  last_error: string
  feed_title: string
}

/** Detalle de un item (GET /api/info/:id): la lista más el contenido. */
export interface InfoDetail extends ItemView {
  content: string
}

/** Episodio de podcast (GET/POST /api/podcasts). audio_url es firmada y caduca. */
export interface PodcastView {
  id: string
  title: string
  status: string
  news_count: number
  credits: string[]
  script: { schema_version: number; lines: { speaker: 'A' | 'B'; text: string }[] } | null
  audio_url?: string
  generated_at?: string | null
  created?: string
}

/** Medio con sus canales (GET /api/sources). */
export interface SourceView {
  id: string
  name: string
  website_url: string
  enabled: boolean
  archived: boolean
  channels: ChannelView[]
}
