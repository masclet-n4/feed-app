
import { pb } from './client'
import { collectExternalIds, type ChannelPatch, type ChannelStatus, type FeedInfoRecord, type FeedRepository, type InfoStatePatch } from '../feed-repository'
import type { FeedChannel, FeedInfo, FeedInfoDraft, FeedSource, InfoQuery, PodcastRecord } from '../../types/feed'
import { AppError } from '../../errors'

// Medios y canales no archivados. != true porque archived puede estar vacío en registros antiguos.
const NOT_ARCHIVED = 'feed_channel.archived != true && feed_channel.source.archived != true'

class PocketBaseFeed implements FeedRepository {
  private sourcesCollection = pb.collection('feed_sources')
  private channelsCollection = pb.collection('feed_channels')
  private infoCollection = pb.collection('feed_info')
  private podcastsCollection = pb.collection('podcasts')
  getSources(): Promise<FeedSource[]> {
    return this.sourcesCollection.getFullList<FeedSource>({
      expand: "feed_channels_via_source"
    })
  }

  getChannels(): Promise<FeedChannel[]> {
    return this.channelsCollection.getFullList<FeedChannel>({
      filter: 'enabled = true && archived = false && source.enabled = true && source.archived = false',
      expand: 'source',
    })
  }

  getChannelsBySourceId(sourceId: string): Promise<FeedChannel[]> {
    return this.channelsCollection.getFullList<FeedChannel>({
      filter: pb.filter('source = {:sourceId}', { sourceId }),
    })
  }

  saveInfo(info: FeedInfoDraft) {
    return this.infoCollection.create(info, { requestKey: info.external_id })
  }

  getExternalIds(channelId: string, sinceIso?: string): Promise<Set<string>> {
    return collectExternalIds((page) => this.infoCollection.getList<{ external_id: string }>(page, 1000, {
      // Ventana reciente: sin ella, cada ciclo trae los ids de todo el histórico del canal.
      filter: sinceIso
        ? pb.filter('feed_channel = {:c} && published_at >= {:since}', { c: channelId, since: sinceIso })
        : pb.filter('feed_channel = {:c}', { c: channelId }),
      sort: '-published_at',
      fields: 'external_id',
    }))
  }

  listInfo(q: InfoQuery) {
    const filters: string[] = []
    // != true en vez de = false: archived puede estar vacío en registros antiguos
    if (!q.archived) filters.push(NOT_ARCHIVED)
    if (q.unread) filters.push("read_at = ''")
    if (q.saved) filters.push("saved_at != ''")
    if (q.source) filters.push(pb.filter('feed_channel.source = {:s}', { s: q.source }))
    if (q.channel) filters.push(pb.filter('feed_channel = {:c}', { c: q.channel }))
    if (q.type) filters.push(pb.filter('type = {:t}', { t: q.type }))
    if (q.q) filters.push(pb.filter('(title ~ {:q} || excerpt ~ {:q})', { q: q.q }))
    // ponytail: desempate por id; created no se puede ordenar en este PocketBase
    return this.infoCollection.getList<FeedInfoRecord>(q.page, q.perPage, {
      ...(filters.length ? { filter: filters.join(' && ') } : {}),
      sort: '-published_at,-id',
      expand: 'feed_channel,feed_channel.source',
      fields: 'id,title,url,excerpt,type,published_at,read_at,saved_at,media,feed_channel,expand.feed_channel.id,expand.feed_channel.name,expand.feed_channel.expand.source.id,expand.feed_channel.expand.source.name',
    })
  }

  createSource(source: Partial<FeedSource>) {
    return this.sourcesCollection.create<FeedSource>(source)
  }

  updateSource(id: string, patch: Partial<FeedSource>) {
    return this.sourcesCollection.update<FeedSource>(id, patch)
  }

  getInfo(id: string) {
    return this.infoCollection.getOne<FeedInfoRecord>(id, { expand: 'feed_channel,feed_channel.source' })
  }

  createPodcast(podcast: Partial<PodcastRecord>) {
    return this.podcastsCollection.create<PodcastRecord>(podcast)
  }

  updatePodcast(id: string, patch: Partial<PodcastRecord>) {
    return this.podcastsCollection.update<PodcastRecord>(id, patch)
  }

  getPodcast(id: string) {
    return this.podcastsCollection.getOne<PodcastRecord>(id)
  }

  deletePodcast(id: string) {
    return this.podcastsCollection.delete(id)
  }

  listPodcasts() {
    // Sin sort por created: este PocketBase no lo permite (igual que en listInfo).
    return this.podcastsCollection.getList<PodcastRecord>(1, 100).then((r) => r.items)
  }

  updateInfo(id: string, patch: InfoStatePatch) {
    return this.infoCollection.update<FeedInfo>(id, patch)
  }

  updateChannel(id: string, patch: ChannelPatch) {
    return this.channelsCollection.update<FeedChannel>(id, patch)
  }

  updateChannelStatus(id: string, status: ChannelStatus) {
    return this.channelsCollection.update<FeedChannel>(id, status)
  }

  // ponytail: borra noticias de una en una; bien para uso personal, batch delete si un canal tiene miles.
  async deleteChannel(id: string) {
    for (;;) {
      const batch = await this.infoCollection.getList(1, 500, {
        filter: pb.filter('feed_channel = {:c}', { c: id }),
        fields: 'id',
      })
      if (!batch.items.length) break
      for (const i of batch.items) await this.infoCollection.delete(i.id)
    }
    await this.channelsCollection.delete(id)
  }

  async deleteSource(id: string) {
    for (const c of await this.getChannelsBySourceId(id)) await this.deleteChannel(c.id)
    await this.sourcesCollection.delete(id)
  }

  async createChannel(sourceId: string, channel: Partial<FeedChannel>) {
    // ponytail: check-then-create, racy under concurrent requests; unique index on config.url if it matters
    const existing = await this.channelsCollection.getList(1, 1, {
      filter: pb.filter('config.url = {:url}', { url: channel.config?.url }),
    })
    if (existing.totalItems) throw new AppError(409, 'duplicate', 'Ya existe un canal con esa URL')
    // source va después del spread para que el body no pueda cambiar el medio de la URL
    return this.channelsCollection.create<FeedChannel>({
      enabled: true,
      archived: false,
      ...channel,
      source: sourceId,
    })
  }
}

export const feedRepository = new PocketBaseFeed()
