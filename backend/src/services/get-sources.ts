import type { FeedRepository } from '../database/feed-repository'
import type { SourceView } from '../types/feed'


export const getSources = async (feedRepository: FeedRepository): Promise<SourceView[]> => {
  const sources = await feedRepository.getSources()
  return sources.map((s) => ({
    id: s.id,
    name: s.name,
    website_url: s.website_url,
    enabled: s.enabled,
    archived: s.archived,
    channels: (s.expand?.feed_channels_via_source ?? []).map((ch) => ({
      id: ch.id,
      name: ch.name,
      type: ch.type,
      config: ch.config,
      enabled: ch.enabled,
      archived: ch.archived,
      last_checked_at: ch.last_checked_at,
      last_error: ch.last_error,
      feed_title: ch.feed_title,
      feed_description: ch.feed_description,
      language: ch.language,
      feed_last_build_at: ch.feed_last_build_at,
    })),
  }))
}
