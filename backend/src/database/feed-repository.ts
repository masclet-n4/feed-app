import type { FeedChannel, FeedInfo, FeedInfoDraft, FeedSource, InfoQuery, PodcastRecord } from '../types/feed'

/** Estado que el polling escribe en el canal tras cada consulta. */
export type ChannelStatus = Partial<Pick<FeedChannel, 'last_checked_at' | 'last_error' | 'etag' | 'last_modified'>>

/** Campos que el cliente puede cambiar en un canal. */
export type ChannelPatch = Partial<Pick<FeedChannel, 'name' | 'enabled' | 'archived'>>

/** Fechas de lectura/guardado; '' las borra. */
export type InfoStatePatch = { read_at?: string; saved_at?: string }

/** Item con su canal y medio expandidos. */
export type FeedInfoRecord = FeedInfo & {
  expand?: { feed_channel?: FeedChannel & { expand?: { source?: FeedSource } } }
}

export async function collectExternalIds(
  fetchPage: (page: number) => Promise<{ items: { external_id: string }[]; totalPages: number }>,
): Promise<Set<string>> {
  const ids = new Set<string>()
  for (let page = 1; ; page++) {
    const result = await fetchPage(page)
    for (const item of result.items) ids.add(item.external_id)
    if (page >= result.totalPages) return ids
  }
}

export interface FeedRepository {
  getSources(): Promise<FeedSource[]>
  /** Solo canales activos cuyo medio también está activo y no archivado. */
  getChannels(): Promise<FeedChannel[]>
  getChannelsBySourceId(sourceId: string): Promise<FeedChannel[]>
  createSource(source: Partial<FeedSource>): Promise<FeedSource | undefined>
  updateSource(id: string, patch: Partial<FeedSource>): Promise<FeedSource>
  createChannel(sourceId: string, channel: Partial<FeedChannel>): Promise<FeedChannel>
  updateChannel(id: string, patch: ChannelPatch): Promise<FeedChannel>
  updateChannelStatus(id: string, status: ChannelStatus): Promise<FeedChannel>
  /** Borra el canal y sus noticias. */
  deleteChannel(id: string): Promise<void>
  /** Borra el medio, sus canales y sus noticias. */
  deleteSource(id: string): Promise<void>
  saveInfo(info: FeedInfoDraft): Promise<{ id: string }>
  getExternalIds(channelId: string, sinceIso?: string): Promise<Set<string>>
  listInfo(query: InfoQuery): Promise<{ items: FeedInfoRecord[]; page: number; perPage: number; totalItems: number }>
  updateInfo(id: string, patch: InfoStatePatch): Promise<FeedInfo>
  getInfo(id: string): Promise<FeedInfoRecord>
  createPodcast(podcast: Partial<PodcastRecord>): Promise<PodcastRecord>
  updatePodcast(id: string, patch: Partial<PodcastRecord>): Promise<PodcastRecord>
  getPodcast(id: string): Promise<PodcastRecord>
  listPodcasts(): Promise<PodcastRecord[]>
  deletePodcast(id: string): Promise<void>
}
