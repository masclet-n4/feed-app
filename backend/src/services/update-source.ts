import type { FeedRepository } from '../database/feed-repository'
import type { FeedSource } from '../types/feed'
import { toSourceSummary } from './add-source'


export const updateSource = async (feedRepository: FeedRepository, id: string, patch: Partial<FeedSource>) => {
  return toSourceSummary(await feedRepository.updateSource(id, patch))
}
