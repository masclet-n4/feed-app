import type { FeedRepository, InfoStatePatch } from '../database/feed-repository'

/** El cliente manda booleanos; el servidor pone la fecha. read:false/saved:false borra la fecha. */
export const setInfoState = async (feedRepository: FeedRepository, id: string, state: { read?: boolean; saved?: boolean }) => {
  const now = new Date().toISOString()
  const patch: InfoStatePatch = {}
  if (state.read !== undefined) patch.read_at = state.read ? now : ''
  if (state.saved !== undefined) patch.saved_at = state.saved ? now : ''
  const r = await feedRepository.updateInfo(id, patch)
  return { id: r.id, read_at: r.read_at, saved_at: r.saved_at }
}
