<script lang="ts">
  import { inbox, isRecent, recentCount, reloadInbox, markRead } from './inbox.svelte'
  import { nav, go } from '../nav/nav.svelte'
  import { reader } from '../reader/reader.svelte'
  import { sources } from '../sources/sources.svelte'
  import Skeleton from '../ui/Skeleton.svelte'
  import Icon from '../ui/Icon.svelte'

  let searchTimer: ReturnType<typeof setTimeout> | undefined

  const unreadCount = $derived(inbox.items.filter((i) => !i.read_at).length)
  const newLast5Min = $derived(recentCount())

  // Tipos únicos presentes (o fallback básico) para el filtro Tipo.
  const types = $derived([...new Set(inbox.items.map((i) => i.type).filter(Boolean))])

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

  function onSearchInput(val: string) {
    inbox.q = val
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => reloadInbox(nav.view), 300)
  }

  function setUnread(only: boolean) {
    if (inbox.unreadOnly === only) return
    inbox.unreadOnly = only
    reloadInbox(nav.view)
  }

  function onSourceChange(val: string) {
    inbox.sourceId = val
    reloadInbox(nav.view)
  }

  function onTypeChange(val: string) {
    inbox.type = val
    reloadInbox(nav.view)
  }

  function openItem(item: (typeof inbox.items)[number]) {
    reader.open(item)
    if (!item.read_at) {
      markRead(item.id, true).catch(() => {})
    }
  }

  function goAddSource() {
    sources.openAddOnMount = true
    go('fuentes')
  }

  const hasFilters = $derived(Boolean(inbox.unreadOnly || inbox.sourceId || inbox.type || inbox.q.trim()))
</script>

<div class="flex h-full flex-col bg-white">
  <!-- Cabecera móvil (en escritorio la cabecera superior vive en App.svelte para abarcar lista + lector) -->
  <div class="px-5 pt-4 md:hidden">
    <h1 class="text-2xl font-bold text-ink">{nav.view === 'guardados' ? 'Guardados' : 'Bandeja'}</h1>
    <p class="mt-0.5 text-xs text-muted tabular-nums">
      {nav.view === 'guardados' ? `${inbox.totalItems} guardados` : `${unreadCount} sin leer`}
    </p>

    <!-- Buscador móvil -->
    <label class="relative mt-4 block">
      <Icon name="search" class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        type="search"
        name="q"
        aria-label="Buscar artículos"
        autocomplete="off"
        value={inbox.q}
        oninput={(e) => onSearchInput(e.currentTarget.value)}
        placeholder="Buscar artículos…"
        class="h-10 w-full rounded-md bg-surface pl-10 pr-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ink/15"
      />
    </label>
  </div>

  <!-- Barra de filtros -->
  <div class="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 md:px-6">
    {#if nav.view === 'bandeja'}
      <button
        class="h-11 rounded-md px-3.5 text-xs transition md:h-9 { !inbox.unreadOnly ? 'bg-line font-bold text-ink' : 'bg-surface text-ink-2 hover:bg-line/70' }"
        onclick={() => setUnread(false)}
      >Todo</button>
      <button
        class="h-11 rounded-md px-3.5 text-xs transition md:h-9 { inbox.unreadOnly ? 'bg-line font-bold text-ink' : 'bg-surface text-ink-2 hover:bg-line/70' }"
        onclick={() => setUnread(true)}
      >Sin leer</button>
    {/if}

    <select
      aria-label="Filtrar por tipo"
      value={inbox.type}
      onchange={(e) => onTypeChange(e.currentTarget.value)}
      class="h-11 rounded-md bg-surface px-2.5 text-xs text-ink-2 md:h-9"
    >
      <option value="">Tipo ▾</option>
      {#each types as t (t)}
        <option value={t}>{t}</option>
      {/each}
    </select>

    <select
      aria-label="Filtrar por fuente"
      value={inbox.sourceId}
      onchange={(e) => onSourceChange(e.currentTarget.value)}
      class="h-11 max-w-[160px] truncate rounded-md bg-surface px-2.5 text-xs text-ink-2 md:h-9"
    >
      <option value="">Fuente ▾</option>
      {#each sources.items as s (s.id)}
        <option value={s.id}>{s.name}</option>
      {/each}
    </select>
  </div>

  <!-- Aviso de nuevos llegados en los últimos 5 min -->
  {#if newLast5Min > 0 && nav.view === 'bandeja'}
    <div aria-live="polite" class="mx-5 mt-3 rounded-md bg-surface px-3 py-2 text-xs text-ink-2 md:mx-6">
      En los últimos 5 min han llegado <strong class="font-bold text-ink">{newLast5Min}</strong> {newLast5Min === 1 ? 'nuevo' : 'nuevos'}
    </div>
  {/if}

  {#if inbox.error}
    <p role="alert" class="mx-5 mt-3 rounded-md bg-error-bg px-3 py-2 text-xs text-error-ink md:mx-6">{inbox.error}</p>
  {/if}

  <!-- Lista -->
  <div class="flex-1 overflow-y-auto">
    {#if inbox.loading && inbox.items.length === 0}
      <div class="space-y-4 p-5"><Skeleton lines={4} /></div>
    {:else if inbox.items.length === 0}
      <!-- Estado vacío fiel a pantalla 08 -->
      <div class="flex flex-col items-center justify-center px-6 py-16 text-center">
        <div class="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-surface text-muted">
          <Icon name={nav.view === 'guardados' ? 'star' : 'inbox'} class="h-8 w-8" />
        </div>
        <h2 class="mt-6 text-lg font-bold text-ink">
          {#if hasFilters}
            Sin resultados
          {:else if nav.view === 'guardados'}
            No tienes guardados
          {:else}
            Tu bandeja está vacía
          {/if}
        </h2>
        <p class="mt-2 max-w-[300px] text-[13px] text-muted">
          {#if hasFilters}
            Prueba a limpiar la búsqueda o cambiar los filtros.
          {:else if nav.view === 'guardados'}
            Marca con estrella los artículos que quieras leer más tarde.
          {:else}
            Añade una fuente y lo nuevo aparecerá aquí. Puedes empezar con un feed RSS.
          {/if}
        </p>
        {#if !hasFilters && nav.view === 'bandeja'}
          <button
            class="mt-6 inline-flex h-11 w-full max-w-[260px] items-center justify-center gap-2 rounded-md bg-ink px-4 text-sm font-bold text-white transition hover:bg-body"
            onclick={goAddSource}
          >
            <Icon name="plus" class="h-4 w-4" />
            <span>Añadir fuente</span>
          </button>
        {/if}
      </div>
    {:else}
      <p class="hidden px-6 pt-4 pb-2 text-sm font-bold text-ink md:block">Lo más reciente</p>
      <ul class="divide-y divide-line px-5 md:divide-y-0 md:px-3">
        {#each inbox.items as item (item.id)}
          {@const selected = reader.item?.id === item.id}
          {@const recent = isRecent(item.id)}
          <li>
            <button
              class="w-full py-3.5 text-left transition md:rounded-md md:px-4 md:py-3.5 {selected ? 'md:bg-surface' : 'md:hover:bg-canvas'}"
              onclick={() => openItem(item)}
            >
              <div class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted md:text-xs">
                {#if !item.read_at}
                  <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true"></span>
                {/if}
                <span class="truncate">
                  {item.source.name} · {item.type || item.channel.name} · {relTime(item.published_at)}
                </span>
                {#if recent}
                  <span class="ml-auto shrink-0 rounded bg-ink px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                    Nuevo
                  </span>
                {/if}
              </div>

              <p class="mt-1.5 line-clamp-2 text-sm leading-snug md:text-[15px] {item.read_at ? 'font-normal text-ink-2' : 'font-bold text-ink'}">
                {item.title}
              </p>

              {#if item.excerpt}
                <p class="mt-1 line-clamp-1 text-xs text-muted">
                  {item.excerpt}
                </p>
              {/if}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>
