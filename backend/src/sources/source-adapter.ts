import type { FeedChannel, FeedInfoDraft } from '../types/feed'

/** Item que devuelve un adaptador; el polling añade feed_channel. */
export type ItemDraft = Omit<FeedInfoDraft, 'feed_channel'>

export interface PollResult {
  items: ItemDraft[]
  /** true si el servidor dijo que no hay cambios desde la última consulta. */
  notModified?: boolean
  /** Validadores para la próxima consulta; el polling los guarda en el canal. */
  validators?: { etag?: string; last_modified?: string }
}

export interface SourceAdapter {
  /** Lanza error si la consulta falla. */
  poll(channel: FeedChannel): Promise<PollResult>
}
