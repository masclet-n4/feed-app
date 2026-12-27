import { describe, expect, it } from 'bun:test'
import { selectPodcastItems } from './podcast'
import type { ItemView } from '../types/feed'

const item = (over: Partial<ItemView>): ItemView => ({
  id: 'x',
  title: 'Titular',
  url: 'https://example.com/x',
  excerpt: 'Un resumen suficientemente largo de la noticia para el podcast.',
  type: '',
  published_at: '2026-12-27 20:00:00.000Z',
  read_at: '',
  saved_at: '',
  media: [],
  channel: { id: 'c1', name: 'Portada' },
  source: { id: 's1', name: 'El Mundo' },
  ...over,
})

describe('selectPodcastItems', () => {
  const now = new Date('2026-12-27T21:00:00Z')

  it('keeps recent items with excerpt and trims fields', () => {
    const selected = selectPodcastItems([
      item({ excerpt: '  Primera   línea\ncon espacios. ' + 'x '.repeat(200) }),
    ], now)
    expect(selected).toHaveLength(1)
    expect(selected[0].medio).toBe('El Mundo')
    expect(selected[0].excerpt.length).toBeLessThanOrEqual(300)
    expect(selected[0].excerpt).not.toContain('\n')
  })

  it('drops old items and items without usable excerpt', () => {
    const selected = selectPodcastItems([
      item({ published_at: '2026-12-27 10:00:00.000Z' }),
      item({ excerpt: 'corto' }),
      item({ excerpt: '' }),
    ], now)
    expect(selected).toEqual([])
  })

  it('caps at 25 items', () => {
    const many = Array.from({ length: 40 }, () => item({}))
    expect(selectPodcastItems(many, now)).toHaveLength(25)
  })
})
