<script lang="ts">
  import { reader } from './reader.svelte'
  import { inbox, markRead, markSaved, adjacentItem, friendlyError, inboxTotalPages } from '../inbox/inbox.svelte'
  import { nav } from '../nav/nav.svelte'
  import { api } from '../api/client'
  import Icon from '../ui/Icon.svelte'

  // Tiempo relativo corto fiel al Figcraft ("hace 12 min", "hace 2 h", "ayer").
  function relTime(s: string): string {
    if (!s) return ''
    const ms = Date.now() - new Date(s.replace(' ', 'T')).getTime()
    const min = Math.max(0, Math.floor(ms / 60_000))
    if (min < 1) return 'ahora'
    if (min < 60) return `hace ${min} min`
    const h = Math.floor(min / 60)
    if (h < 24) return `hace ${h} h`
    const d = Math.floor(h / 24)
    return d === 1 ? 'ayer' : `hace ${d} d`
  }

  const id = $derived(reader.item?.id)
  let content = $state('')
  let loading = $state(false)
  let error = $state('')

  // Índice actual dentro de la lista visible para Anterior / Siguiente (cruza páginas).
  const idx = $derived(id ? inbox.items.findIndex((i) => i.id === id) : -1)
  const canPrev = $derived(idx > 0 || inbox.page > 1)
  const canNext = $derived(idx >= 0 && (idx < inbox.items.length - 1 || inbox.page < inboxTotalPages()))
  let navigating = $state(false)

  async function goAdjacent(dir: 1 | -1) {
    if (navigating || !id) return
    navigating = true
    try {
      const target = await adjacentItem(id, dir)
      if (target) reader.open(target)
    } catch {
      error = 'No se pudo cargar el artículo vecino'
    } finally {
      navigating = false
    }
  }

  $effect(() => {
    const current = id
    if (!current) return
    content = ''
    loading = true
    error = ''
    api
      .getInfo(current)
      .then((d) => { if (reader.item?.id === current) content = d.content ?? '' })
      .catch((e) => { error = friendlyError(e, 'No se pudo cargar el artículo') })
      .finally(() => { loading = false })
  })

  async function act(action: () => Promise<{ read_at: string; saved_at: string }>) {
    error = ''
    try {
      const s = await action()
      if (reader.item) reader.item = { ...reader.item, read_at: s.read_at, saved_at: s.saved_at }
    } catch (e) {
      error = friendlyError(e, 'No se pudo guardar el cambio')
    }
  }
</script>

{#if reader.item}
  {@const item = reader.item}
  {@const images = item.media.filter((m) => m.type === 'image')}
  {@const videos = item.media.filter((m) => m.type === 'video')}
  <div class="flex h-full flex-col bg-white">
    <!-- Top bar móvil -->
    <header class="sticky top-0 z-10 flex h-[62px] shrink-0 items-center justify-between border-b border-line bg-white px-4 md:hidden">
      <button class="inline-flex items-center gap-2 text-sm font-bold text-ink" onclick={() => reader.close()}>
        <Icon name="arrow-left" class="h-4 w-4" />
        <span>{nav.view === 'guardados' ? 'Guardados' : 'Bandeja'}</span>
      </button>
      <div class="flex items-center gap-1">
        <button
          class="inline-flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-surface"
          aria-label={item.saved_at ? 'Quitar de guardados' : 'Guardar'}
          onclick={() => act(() => markSaved(item.id, !item.saved_at))}
        >
          <Icon name="star" class="h-5 w-5" filled={Boolean(item.saved_at)} />
        </button>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-surface"
          aria-label="Abrir original"
        >
          <Icon name="external-link" class="h-5 w-5" />
        </a>
      </div>
    </header>

    <!-- Contenido del artículo -->
    <article class="flex-1 overflow-y-auto px-5 py-6 pb-24 md:px-9 md:py-8 md:pb-10">
      <div class="mx-auto max-w-[600px]">
        <p class="text-[11px] font-bold uppercase tracking-wide text-muted md:text-xs">
          {item.source.name} · {item.type || item.channel.name} · {relTime(item.published_at)}
        </p>

        <h1 class="mt-3 text-2xl font-bold leading-snug text-ink md:text-[26px]">
          {item.title}
        </h1>

        <p class="mt-3 text-xs text-muted md:text-[13px]">
          {item.channel.name} · ID: {item.id}
        </p>

        <!-- Acciones en escritorio -->
        <div class="mt-6 hidden flex-wrap items-center gap-2.5 md:flex">
          <button
            class="inline-flex h-[38px] items-center gap-2 rounded-md bg-surface px-4 text-[13px] text-ink transition hover:bg-line"
            onclick={() => act(() => markSaved(item.id, !item.saved_at))}
          >
            <Icon name="star" class="h-4 w-4" filled={Boolean(item.saved_at)} />
            <span>{item.saved_at ? 'Guardado' : 'Guardar'}</span>
          </button>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex h-[38px] items-center gap-2 rounded-md bg-surface px-4 text-[13px] text-ink transition hover:bg-line"
          >
            <Icon name="external-link" class="h-4 w-4" />
            <span>Abrir original</span>
          </a>
          <button
            class="inline-flex h-[38px] items-center gap-2 rounded-md bg-surface px-4 text-[13px] text-ink transition hover:bg-line"
            onclick={() => act(() => markRead(item.id, !item.read_at))}
          >
            <span>{item.read_at ? 'Marcar no leído' : 'Marcar leído'}</span>
          </button>
          <div class="ml-auto flex items-center gap-1">
            <button
              class="inline-flex h-[38px] items-center gap-1 rounded-md px-2.5 text-xs text-ink-2 transition hover:bg-surface disabled:opacity-35"
              disabled={!canPrev || navigating}
              onclick={() => goAdjacent(-1)}
            >
              <Icon name="arrow-left" class="h-3.5 w-3.5" />
              <span>Anterior</span>
            </button>
            <button
              class="inline-flex h-[38px] items-center gap-1 rounded-md px-2.5 text-xs text-ink-2 transition hover:bg-surface disabled:opacity-35"
              disabled={!canNext || navigating}
              onclick={() => goAdjacent(1)}
            >
              <span>Siguiente</span>
              <Icon name="arrow-right" class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {#if !loading && !content && item.excerpt}
          <div class="mt-5 rounded-md bg-warn-bg px-3.5 py-2.5 text-[11px] font-bold text-ink">
            Contenido parcial · solo se muestra el extracto
          </div>
        {/if}

        <hr class="my-6 border-line" />

        {#each images.slice(0, 1) as img (img.url)}
          <img
            src={img.url}
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            class="mb-5 aspect-[16/9] w-full rounded-md bg-surface object-cover"
            onerror={(e) => (e.currentTarget as HTMLImageElement).remove()}
          />
        {/each}

        {#if loading}
          <p class="text-sm text-muted">Cargando contenido…</p>
        {:else if content}
          <div class="space-y-4 text-[15px] leading-relaxed text-body md:text-base [&_a]:text-ink [&_a]:underline [&_img]:w-full [&_img]:rounded-md">
            {@html content}
          </div>
        {:else if item.excerpt}
          <p class="text-[15px] leading-relaxed text-body md:text-base">{item.excerpt}</p>
        {:else}
          <div class="rounded-md bg-warn-bg px-3.5 py-2.5 text-xs font-medium text-warn-ink">
            Sin contenido completo en el feed. Ábrelo en el enlace original.
          </div>
        {/if}

        {#each images.slice(1) as img (img.url)}
          <img
            src={img.url}
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            class="mt-5 aspect-[16/9] w-full rounded-md bg-surface object-cover"
            onerror={(e) => (e.currentTarget as HTMLImageElement).remove()}
          />
        {/each}

        {#each videos as v (v.url)}
          <a href={v.url} target="_blank" rel="noopener noreferrer" class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink underline">
            Ver vídeo <Icon name="external-link" class="h-3.5 w-3.5" />
          </a>
        {/each}

        {#if error}
          <p class="mt-5 rounded-md bg-error-bg px-3.5 py-2.5 text-sm text-error-ink">{error}</p>
        {/if}
      </div>
    </article>

    <!-- Barra inferior fija móvil (74px) -->
    <footer class="fixed inset-x-0 bottom-0 z-20 flex min-h-[74px] items-center justify-between border-t border-line bg-white px-4 pb-[env(safe-area-inset-bottom)] md:hidden">
      <button
        class="inline-flex min-h-11 items-center gap-1.5 px-3 py-2 text-xs text-ink-2 disabled:opacity-35"
        disabled={!canPrev || navigating}
        onclick={() => goAdjacent(-1)}
      >
        <Icon name="arrow-left" class="h-3.5 w-3.5" />
        <span>Anterior</span>
      </button>
      <button
        class="min-h-11 px-3 py-2 text-xs text-ink-2"
        onclick={() => act(() => markRead(item.id, !item.read_at))}
      >
        {item.read_at ? '○ No leído' : '● Leído'}
      </button>
      <button
        class="inline-flex min-h-11 items-center gap-1.5 px-3 py-2 text-xs text-ink-2 disabled:opacity-35"
        disabled={!canNext || navigating}
        onclick={() => goAdjacent(1)}
      >
        <span>Siguiente</span>
        <Icon name="arrow-right" class="h-3.5 w-3.5" />
      </button>
    </footer>
  </div>
{:else}
  <!-- Escritorio sin artículo seleccionado -->
  <div class="hidden h-full flex-col items-center justify-center p-8 text-center md:flex">
    <p class="text-sm font-medium text-ink-2">Selecciona un artículo para leerlo</p>
    <p class="mt-1 text-xs text-muted">El contenido completo aparecerá aquí.</p>
  </div>
{/if}
