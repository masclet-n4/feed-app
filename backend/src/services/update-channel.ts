import type { ChannelPatch, FeedRepository } from '../database/feed-repository'
import type { ChannelView, FeedChannel } from '../types/feed'

export const toChannelView = (c: FeedChannel): ChannelView => ({
  id: c.id,
  name: c.name,
  type: c.type,
  config: c.config,
  enabled: c.enabled,
  archived: c.archived,
  last_checked_at: c.last_checked_at,
  last_error: c.last_error,
  feed_title: c.feed_title,
  feed_description: c.feed_description,
  language: c.language,
  feed_last_build_at: c.feed_last_build_at,
})

export const updateChannel = async (feedRepository: FeedRepository, id: string, patch: ChannelPatch): Promise<ChannelView> => {
  return toChannelView(await feedRepository.updateChannel(id, patch))
}
