import type { FeedRepository } from '../database/feed-repository'
import type { FeedSource } from '../types/feed'

export interface AddSourceInput {
  name: string
  website_url?: string
}

/** Medio sin canales: lo que devuelven POST y PATCH de fuentes. */
export const toSourceSummary = (s: FeedSource) => ({
  id: s.id,
  name: s.name,
  website_url: s.website_url,
  enabled: s.enabled,
  archived: s.archived,
})

export const addSource = async (feedRepository: FeedRepository, source: AddSourceInput) => {

  return toSourceSummary(await feedRepository.createSource({
    name: source.name,
    website_url: source.website_url,
    enabled: true,
    archived: false
  }) as FeedSource)
}
