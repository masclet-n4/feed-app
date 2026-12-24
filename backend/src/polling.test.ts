import { expect, test } from 'bun:test'
import { parseRssItems } from './sources/rss'
import { pollChannel } from './services/start-polling'
import type { FeedRepository, ChannelStatus } from './database/feed-repository'
import type { FeedChannel, FeedInfoDraft } from './types/feed'

const channel = { id: 'c1', name: 'Portada', type: 'rss' } as FeedChannel

// Repo falso: guarda lo que se intenta escribir.
const fakeRepo = (known: string[] = []) => {
  const saved: FeedInfoDraft[] = []
  const statuses: ChannelStatus[] = []
  const repo = {
    getExternalIds: async () => new Set(known),
    saveInfo: async (info: FeedInfoDraft) => { saved.push(info); return { id: `id-${saved.length}` } },
    updateChannelStatus: async (_id: string, s: ChannelStatus) => { statuses.push(s); return s as FeedChannel },
  } as unknown as FeedRepository
  return { repo, saved, statuses }
}

const adapterReturning = (items: { external_id: string }[], validators?: { etag?: string }) =>
  ({ poll: async () => ({ items: items as any, validators }) })

test('no guarda items ya conocidos ni repetidos dentro del mismo lote', async () => {
  const { repo, saved } = fakeRepo(['a'])
  await pollChannel(repo, channel, adapterReturning([{ external_id: 'a' }, { external_id: 'b' }, { external_id: 'b' }]))
  expect(saved.map((i) => i.external_id)).toEqual(['b'])
})

test('un adaptador que falla deja last_error y no lanza', async () => {
  const { repo, statuses } = fakeRepo()
  const failing = { poll: async () => { throw new Error('HTTP 503') } }
  const ids = await pollChannel(repo, channel, failing)
  expect(ids).toEqual([])
  expect(statuses[0]?.last_error).toBe('HTTP 503')
  expect(statuses[0]?.last_checked_at).toBeDefined()
})

test('guarda los validadores que devuelve el adaptador', async () => {
  const { repo, statuses } = fakeRepo()
  await pollChannel(repo, channel, adapterReturning([], { etag: '"v2"' }))
  expect(statuses[0]).toMatchObject({ etag: '"v2"', last_error: '' })
})

test('normaliza RSS: item único, guid como objeto, fecha inválida, sin id', () => {
  const xml = {
    rss: { channel: { item: { guid: { '#text': 'g1' }, title: 'Uno', pubDate: 'no es fecha', link: 'https://x/1' } } },
  }
  expect(parseRssItems(xml)).toEqual([{
    external_id: 'g1', url: 'https://x/1', title: 'Uno', excerpt: null, content: undefined,
    published_at: undefined, media: [],
  }])
  const sinId = { rss: { channel: { item: [{ title: 'sin nada' }] } } }
  expect(parseRssItems(sinId)).toEqual([])
})

test('si un item no se guarda, no avanza los validadores (el 304 no reintentaría ese item)', async () => {
  const statuses: ChannelStatus[] = []
  const repo = {
    getExternalIds: async () => new Set<string>(),
    saveInfo: async (info: FeedInfoDraft) => {
      if (info.external_id === 'b') throw new Error('PB caído')
      return { id: info.external_id }
    },
    updateChannelStatus: async (_id: string, s: ChannelStatus) => { statuses.push(s); return s as FeedChannel },
  } as unknown as FeedRepository
  await pollChannel(repo, channel, adapterReturning([{ external_id: 'a' }, { external_id: 'b' }], { etag: '"v2"' }))
  expect(statuses[0]?.etag).toBeUndefined()
  expect(statuses[0]?.last_error).toBe('1 items no guardados')
})

test('excerpt usa description aunque no haya content:encoded y decodifica entidades RSS', () => {
  const xml = { rss: { channel: { item: { guid: 'g2', title: '&quot;Dos&quot;', description: 'Fuentes dicen &amp;quot;hola&amp;quot; &#8212; fin' } } } }
  expect(parseRssItems(xml)[0]).toMatchObject({
    title: '"Dos"',
    excerpt: 'Fuentes dicen "hola" — fin',
    content: undefined,
  })
})

test('media: media:content (varios), thumbnail y enclosure, sin duplicados ni URLs no http', () => {
  const xml = { rss: { channel: { item: { guid: 'g3', title: 'Tres', link: 'https://x/3', 'media:content': [
    { '@url': 'https://x/a.jpg', '@type': 'image/jpeg' },
    { '@url': 'https://x/a.jpg', '@type': 'image/jpeg' },
    { '@url': 'https://x/v.mp4', '@medium': 'video' },
    { '@url': 'ftp://x/no.jpg', '@type': 'image/jpeg' },
  ], enclosure: { '@url': 'https://x/e.mp3', '@type': 'audio/mpeg' } } } } }
  expect(parseRssItems(xml)[0]?.media).toEqual([
    { url: 'https://x/a.jpg', type: 'image' },
    { url: 'https://x/v.mp4', type: 'video' },
  ])
})
