
import { pb } from './client'
import { ClientResponseError } from 'pocketbase'
import type { ChannelPatch, ChannelStatus, FeedInfoRecord, FeedRepository, InfoStatePatch } from '../feed-repository'
import type { FeedChannel, FeedInfo, FeedInfoDraft, FeedSource, InfoQuery } from '../../types/feed'
import { AppError } from '../../errors'

// Traduce los 404/400 de PocketBase a errores de aplicación; el resto sigue siendo 500 interno.
const run = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ClientResponseError && e.status === 404) throw new AppError(404, 'not_found', 'Registro no encontrado')
    if (e instanceof ClientResponseError && e.status === 400) {
      const data = (e.response?.data ?? {}) as Record<string, { message?: string }>
      const details = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v?.message ?? 'no válido']))
      throw new AppError(400, 'validation_failed', 'PocketBase rechazó los datos', details)
    }
    throw e
  }
}

// Medios y canales no archivados. != true porque archived puede estar vacío en registros antiguos.
const NOT_ARCHIVED = 'feed_channel.archived != true && feed_channel.source.archived != true'

class PocketBaseFeed implements FeedRepository {
  private sourcesCollection = pb.collection('feed_sources')
  private channelsCollection = pb.collection('feed_channels')
  private infoCollection = pb.collection('feed_info')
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
    return run(() => this.infoCollection.create(info, { requestKey: info.external_id }))
  }

  // ponytail: solo los 1000 más recientes; un canal con más histórico puede reinsertar items antiguos. Paginar si pasa.
  async getExternalIds(channelId: string): Promise<Set<string>> {
    const record = await this.infoCollection.getList(1, 1000, {
      filter: pb.filter('feed_channel = {:c}', { c: channelId }),
      sort: '-published_at',
      fields: 'external_id',
    })

    return new Set(record.items.map((i) => i.external_id))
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
    return run(() => this.infoCollection.getList<FeedInfoRecord>(q.page, q.perPage, {
      ...(filters.length ? { filter: filters.join(' && ') } : {}),
      sort: '-published_at,-id',
      expand: 'feed_channel,feed_channel.source',
    }))
  }

  createSource(source: Partial<FeedSource>) {
    return run(() => this.sourcesCollection.create<FeedSource>(source))
  }

  updateSource(id: string, patch: Partial<FeedSource>) {
    return run(() => this.sourcesCollection.update<FeedSource>(id, patch))
  }

  getInfo(id: string) {
    return run(() => this.infoCollection.getOne<FeedInfoRecord>(id, { expand: 'feed_channel,feed_channel.source' }))
  }

  updateInfo(id: string, patch: InfoStatePatch) {
    return run(() => this.infoCollection.update<FeedInfo>(id, patch))
  }

  updateChannel(id: string, patch: ChannelPatch) {
    return run(() => this.channelsCollection.update<FeedChannel>(id, patch))
  }

  updateChannelStatus(id: string, status: ChannelStatus) {
    return run(() => this.channelsCollection.update<FeedChannel>(id, status))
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
    await run(() => this.channelsCollection.delete(id))
  }

  async deleteSource(id: string) {
    for (const c of await this.getChannelsBySourceId(id)) await this.deleteChannel(c.id)
    await run(() => this.sourcesCollection.delete(id))
  }

  async createChannel(sourceId: string, channel: Partial<FeedChannel>) {
    // ponytail: check-then-create, racy under concurrent requests; unique index on config.url if it matters
    const existing = await run(() => this.channelsCollection.getList(1, 1, {
      filter: pb.filter('config.url = {:url}', { url: channel.config?.url }),
    }))
    if (existing.totalItems) throw new AppError(409, 'duplicate', 'Ya existe un canal con esa URL')
    // source va después del spread para que el body no pueda cambiar el medio de la URL
    return run(() => this.channelsCollection.create<FeedChannel>({
      enabled: true,
      archived: false,
      ...channel,
      source: sourceId,
    }))
  }
}

export const feedRepository = new PocketBaseFeed()
