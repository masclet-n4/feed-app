import type { FeedRepository } from '../database/feed-repository'
import type { ChannelView, FeedChannel } from '../types/feed'
import { toChannelView } from './update-channel'


export const addChannel = async (feedRepository: FeedRepository, sourceId: string, channel: Partial<FeedChannel>): Promise<ChannelView> => {

  return toChannelView(await feedRepository.createChannel(sourceId, channel))
}
