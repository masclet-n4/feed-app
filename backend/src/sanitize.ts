// Saneado del HTML del feed antes de llegar a la web. Lista blanca: lo que no está en la lista, fuera.
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'select', 'textarea', 'svg', 'math', 'noscript', 'template', 'link', 'meta', 'base'])
const KEEP = new Set(['p', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'blockquote', 'a', 'img', 'figure', 'figcaption'])
const ATTRS: Record<string, string[]> = { a: ['href', 'title'], img: ['src', 'alt', 'title', 'width', 'height'] }
const URL_ATTRS = ['href', 'src']

const isWebUrl = (v: string) => {
  try {
    const u = new URL(v)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

export const sanitizeHtml = (html: string): Promise<string> =>
  new HTMLRewriter()
    .on('*', {
      element(el) {
        const tag = el.tagName
        if (DROP.has(tag)) {
          el.remove()
          return
        }
        if (!KEEP.has(tag)) {
          el.removeAndKeepContent()
          return
        }
        const allowed = ATTRS[tag] ?? []
        // Una imagen sin src válido sería un icono roto.
        if (tag === 'img' && !isWebUrl(el.getAttribute('src') ?? '')) {
          el.remove()
          return
        }
        for (const [name, value] of [...el.attributes]) {
          if (!allowed.includes(name) || (URL_ATTRS.includes(name) && !isWebUrl(value))) el.removeAttribute(name)
        }
        // Los enlaces del contenido abren fuera de la app, sin pasarle referer ni window.opener.
        if (tag === 'a') {
          el.setAttribute('target', '_blank')
          el.setAttribute('rel', 'noopener noreferrer')
        }
      },
    })
    .transform(new Response(html))
    .text()

// Decode entities found in RSS CDATA (which XML.parse correctly leaves untouched).
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
export const decodeEntities = (text: string) => {
  const decode = (value: string) => value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? entity
    const n = code[1]?.toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10)
    return Number.isInteger(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\uFFFD'
  })
  return decode(decode(text))
}

// Texto plano para el extracto de la lista: quita etiquetas y normaliza espacios.
export const stripTags = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
