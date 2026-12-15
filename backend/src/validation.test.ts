import { expect, test } from 'bun:test'
import { AppError } from './errors'
import { parseChannelInput, parseChannelPatch, parseInfoPatch, parseInfoQuery, parseSourceInput, parseSourcePatch } from './validation'

const reject = (fn: () => unknown) => {
  try { fn() } catch (e) { return e as AppError }
  throw new Error('debería rechazar')
}

test('rechaza hosts internos en la URL del canal', () => {
  for (const url of ['http://localhost:8090/x', 'http://127.0.0.1/', 'http://10.0.0.5/', 'http://192.168.1.1/', 'http://172.16.5.1/', 'http://169.254.169.254/latest', 'http://[::1]/']) {
    const err = reject(() => parseChannelInput({ name: 'x', type: 'rss', config: { url } }))
    expect(err.code).toBe('validation_failed')
  }
})

test('acepta URLs públicas y quita campos que no puede fijar el cliente', () => {
  const ch = parseChannelInput({ name: 'Portada', type: 'rss', config: { url: 'https://feeds.elpais.com/x' }, source: 'otro', etag: 'forzado' })
  expect(ch).toEqual({ name: 'Portada', type: 'rss', config: { url: 'https://feeds.elpais.com/x' } })
})

test('canal sin nombre o con URL no http se rechaza', () => {
  expect(reject(() => parseChannelInput([])).code).toBe('validation_failed')
  expect(reject(() => parseChannelInput({ name: '', type: 'rss', config: { url: 'ftp://a.com' } })).details).toEqual(['name: obligatorio', 'config.url: solo http o https'])
})

test('alta de medio pide nombre; website_url es opcional', () => {
  expect(parseSourceInput({ name: ' El País ' })).toEqual({ name: 'El País', website_url: undefined })
  expect(reject(() => parseSourceInput({ name: '', website_url: 'nope' })).details).toEqual(['name: obligatorio', 'website_url: no es una URL válida'])
})

test('patch de canal no permite cambiar la URL ni el medio', () => {
  expect(parseChannelPatch({ name: 'Nueva', enabled: false })).toEqual({ name: 'Nueva', enabled: false })
  expect(reject(() => parseChannelPatch({ config: { url: 'https://otra.com' } })).details).toEqual(['config: campo no permitido'])
  expect(reject(() => parseChannelPatch({ source: 'otro' })).details).toEqual(['source: campo no permitido'])
})

test('query de info valida rangos y flags', () => {
  expect(parseInfoQuery(new URLSearchParams('unread=1&perPage=20&page=2'))).toMatchObject({ unread: true, perPage: 20, page: 2, archived: false })
  expect(reject(() => parseInfoQuery(new URLSearchParams('perPage=500&unread=yes'))).details).toEqual(['perPage: entero entre 1 y 100', 'unread: usa 1'])
  expect(reject(() => parseInfoQuery(new URLSearchParams('source=a b'))).details).toEqual(['source: id no válido'])
})

test('patch de info solo acepta read y saved booleanos', () => {
  expect(parseInfoPatch({ read: true })).toEqual({ read: true })
  expect(reject(() => parseInfoPatch({})).details).toEqual(['read o saved: al menos uno'])
  expect(reject(() => parseInfoPatch({ read: 'si', title: 'x' })).details).toEqual(['title: campo no permitido', 'read: debe ser boolean'])
})

test('patch solo acepta campos conocidos con tipos correctos', () => {
  expect(parseSourcePatch({ enabled: false })).toEqual({ enabled: false })
  expect(reject(() => parseSourcePatch({ source: 'otro' })).details).toEqual(['source: campo no permitido'])
  expect(reject(() => parseSourcePatch({ enabled: 'si' })).details).toEqual(['enabled: debe ser boolean'])
})
