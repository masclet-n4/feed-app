import { AppError } from './errors'
import type { InfoQuery } from './types/feed'

const SOURCE_PATCH_KEYS = ['name', 'website_url', 'enabled', 'archived']

const MAX_BODY_BYTES = 1024 * 1024

export const readJson = async (req: Request): Promise<unknown> => {
  const declared = Number(req.headers.get('content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) {
    throw new AppError(413, 'payload_too_large', `El body supera el máximo de ${MAX_BODY_BYTES} bytes`)
  }
  try {
    // Lectura acotada real: content-length puede mentir o faltar.
    if (!req.body) return JSON.parse(await req.text())
    const reader = req.body.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_BODY_BYTES) {
        await reader.cancel()
        throw new AppError(413, 'payload_too_large', `El body supera el máximo de ${MAX_BODY_BYTES} bytes`)
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch (e) {
    if (e instanceof AppError) throw e
    throw new AppError(400, 'invalid_json', 'El body no es JSON válido')
  }
}

const fail = (errors: string[]) => {
  if (errors.length) throw new AppError(400, 'validation_failed', 'Datos no válidos', errors)
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === 'string' && v.trim() !== ''

// ponytail: solo IPs/hosts literales. Falta resolver DNS y revalidar redirects en el polling (paso 4).
const isPrivateHost = (hostname: string): boolean => {
  const host = hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (host === '::1' || host === '::') return true
  if (/^f[cd]/.test(host) || /^fe[89ab]/.test(host)) return true // fc00::/7, fe80::/10
  const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (!v4) return false
  const [a, b] = [Number(v4[1]), Number(v4[2])]
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

/** Lanza si la URL no es http(s) o apunta a un host literal privado. Devuelve la URL normalizada para el fetch. */
export const assertPublicUrl = (value: string): string => {
  const errors: string[] = []
  checkUrl(value, 'url', errors)
  fail(errors)
  return new URL(value).toString()
}

const checkUrl = (value: unknown, field: string, errors: string[]) => {
  if (!isNonEmptyString(value)) return void errors.push(`${field}: debe ser una URL`)
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return void errors.push(`${field}: no es una URL válida`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return void errors.push(`${field}: solo http o https`)
  if (isPrivateHost(url.hostname)) errors.push(`${field}: host no permitido`)
}

export const parseSourceInput = (body: unknown) => {
  const errors: string[] = []
  if (!isObject(body)) throw new AppError(400, 'validation_failed', 'Datos no válidos', ['body: debe ser un objeto'])
  if (!isNonEmptyString(body.name)) errors.push('name: obligatorio')
  if (body.website_url !== undefined) checkUrl(body.website_url, 'website_url', errors)
  fail(errors)
  // El medio no lleva URL de consulta: los feeds se añaden como canales.
  return { name: (body.name as string).trim(), website_url: body.website_url as string | undefined }
}

export const parseChannelInput = (body: unknown) => {
  const errors: string[] = []
  if (!isObject(body)) throw new AppError(400, 'validation_failed', 'Datos no válidos', ['body: debe ser un objeto'])
  if (!isNonEmptyString(body.name)) errors.push('name: obligatorio')
  if (body.type !== 'rss') errors.push('type: solo "rss"')
  const config = isObject(body.config) ? body.config : {}
  checkUrl(config.url, 'config.url', errors)
  fail(errors)
  // Solo copiamos los campos que el cliente puede fijar; el resto (source, etag, last_error...) lo controla el servidor.
  return { name: (body.name as string).trim(), type: 'rss' as const, config: { url: config.url as string } }
}

export const parseSourcePatch = (body: unknown) => {
  const errors: string[] = []
  if (!isObject(body)) throw new AppError(400, 'validation_failed', 'Datos no válidos', ['body: debe ser un objeto'])
  for (const key of Object.keys(body)) if (!SOURCE_PATCH_KEYS.includes(key)) errors.push(`${key}: campo no permitido`)
  if ('name' in body && !isNonEmptyString(body.name)) errors.push('name: debe ser texto no vacío')
  if ('website_url' in body) checkUrl(body.website_url, 'website_url', errors)
  if ('enabled' in body && typeof body.enabled !== 'boolean') errors.push('enabled: debe ser boolean')
  if ('archived' in body && typeof body.archived !== 'boolean') errors.push('archived: debe ser boolean')
  fail(errors)
  return body as { name?: string; website_url?: string; enabled?: boolean; archived?: boolean }
}

// La URL no se cambia por PATCH: identifica el feed y mezclaría etag/last_modified de otro.
export const parseChannelPatch = (body: unknown) => {
  const errors: string[] = []
  if (!isObject(body)) throw new AppError(400, 'validation_failed', 'Datos no válidos', ['body: debe ser un objeto'])
  for (const key of Object.keys(body)) if (!['name', 'enabled', 'archived'].includes(key)) errors.push(`${key}: campo no permitido`)
  if ('name' in body && !isNonEmptyString(body.name)) errors.push('name: debe ser texto no vacío')
  if ('enabled' in body && typeof body.enabled !== 'boolean') errors.push('enabled: debe ser boolean')
  if ('archived' in body && typeof body.archived !== 'boolean') errors.push('archived: debe ser boolean')
  fail(errors)
  return body as { name?: string; enabled?: boolean; archived?: boolean }
}

export const parseInfoQuery = (p: URLSearchParams): InfoQuery => {
  const errors: string[] = []
  const int = (k: string, def: number, min: number, max: number) => {
    const v = p.get(k)
    if (v === null) return def
    const n = Number(v)
    if (!/^\d+$/.test(v) || n < min || n > max) errors.push(`${k}: entero entre ${min} y ${max}`)
    return n
  }
  const flag = (k: string) => {
    const v = p.get(k)
    if (v !== null && v !== '1') errors.push(`${k}: usa 1`)
    return v === '1'
  }
  const id = (k: string) => {
    const v = p.get(k)
    if (v && !/^[A-Za-z0-9_-]+$/.test(v)) errors.push(`${k}: id no válido`)
    return v || undefined
  }
  const text = (k: string, max: number) => {
    const v = p.get(k)
    if (v && v.length > max) errors.push(`${k}: máximo ${max} caracteres`)
    return v || undefined
  }
  const query = {
    page: int('page', 1, 1, Number.MAX_SAFE_INTEGER),
    perPage: int('perPage', 50, 1, 100),
    unread: flag('unread'),
    saved: flag('saved'),
    archived: flag('archived'),
    source: id('source'),
    channel: id('channel'),
    type: text('type', 50),
    q: text('q', 200),
  }
  fail(errors)
  return query
}

export const parseInfoPatch = (body: unknown) => {
  const errors: string[] = []
  if (!isObject(body)) throw new AppError(400, 'validation_failed', 'Datos no válidos', ['body: debe ser un objeto'])
  for (const key of Object.keys(body)) if (!['read', 'saved'].includes(key)) errors.push(`${key}: campo no permitido`)
  if (!('read' in body) && !('saved' in body)) errors.push('read o saved: al menos uno')
  if ('read' in body && typeof body.read !== 'boolean') errors.push('read: debe ser boolean')
  if ('saved' in body && typeof body.saved !== 'boolean') errors.push('saved: debe ser boolean')
  fail(errors)
  return body as { read?: boolean; saved?: boolean }
}
