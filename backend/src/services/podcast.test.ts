import { describe, expect, it } from 'bun:test'
import { podcastCooldown, selectPodcastItems } from './podcast'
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

describe('podcastCooldown', () => {
  const now = new Date('2026-12-27T21:00:00Z')

  it('no cooldown without previous episode', () => {
    expect(podcastCooldown(undefined, now)).toBeNull()
  })

  it('blocks within 5h with retry seconds and availability', () => {
    const cd = podcastCooldown('2026-12-27 19:30:00.000Z', now)
    expect(cd?.retryAfterSeconds).toBe(12600)
    expect(cd?.availableAt.toISOString()).toBe('2026-12-28T00:30:00.000Z')
  })

  it('allows at and after 5h', () => {
    expect(podcastCooldown('2026-12-27 16:00:00.000Z', now)).toBeNull()
    expect(podcastCooldown('2026-12-27 15:00:00.000Z', now)).toBeNull()
  })

  it('ignores invalid dates', () => {
    expect(podcastCooldown('no-es-fecha', now)).toBeNull()
  })
})
