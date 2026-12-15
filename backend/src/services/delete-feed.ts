import type { FeedRepository } from '../database/feed-repository'

export const deleteChannel = (feedRepository: FeedRepository, id: string) => feedRepository.deleteChannel(id)

export const deleteSource = (feedRepository: FeedRepository, id: string) => feedRepository.deleteSource(id)
