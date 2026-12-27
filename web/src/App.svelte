<script lang="ts">
  import { inbox, reloadInbox } from './lib/inbox/inbox.svelte'
  import { loadSources } from './lib/sources/sources.svelte'
  import { nav } from './lib/nav/nav.svelte'
  import { connectEvents } from './lib/events'
  import InboxList from './lib/inbox/InboxList.svelte'
  import Nav from './lib/nav/Nav.svelte'
  import SourceList from './lib/sources/SourceList.svelte'
  import Reader from './lib/reader/Reader.svelte'
  import PodcastsView from './lib/podcast/PodcastsView.svelte'
  import { reader } from './lib/reader/reader.svelte'
  import Icon from './lib/ui/Icon.svelte'

  let searchTimer: ReturnType<typeof setTimeout> | undefined

  $effect(() => connectEvents())

  // Carga fuentes al arrancar para poblar el filtro de fuentes en Bandeja.
  $effect(() => {
    loadSources()
  })

  $effect(() => {
    reloadInbox(nav.view)
  })

  const unreadCount = $derived(inbox.items.filter((i) => !i.read_at).length)

  function onDesktopSearch(val: string) {
    inbox.q = val
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => reloadInbox(nav.view), 300)
  }
</script>

<div class="flex h-dvh flex-col overflow-hidden bg-white md:flex-row">
  <Nav />

  <main class="flex min-h-0 flex-1 flex-col overflow-hidden pb-[74px] md:pb-0">
    {#if nav.view === 'fuentes'}
      <div class="min-h-0 flex-1 overflow-y-auto">
        <SourceList />
      </div>
    {:else if nav.view === 'podcasts'}
      <div class="min-h-0 flex-1 overflow-y-auto">
        <PodcastsView />
      </div>
    {:else}
      <!-- Cabecera de escritorio (80px) con título + buscador, fiel a 05 Bandeja escritorio -->
      <header class="hidden h-20 shrink-0 items-center justify-between border-b border-line px-8 md:flex">
        <div>
          <h1 class="text-2xl font-bold leading-tight text-ink">
            {nav.view === 'guardados' ? 'Guardados' : 'Bandeja'}
          </h1>
          <p class="mt-0.5 text-[13px] text-muted">
            {nav.view === 'guardados' ? `${inbox.totalItems} guardados` : `${unreadCount} sin leer`}
          </p>
        </div>
        <label class="relative w-full max-w-[460px]">
          <Icon name="search" class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={inbox.q}
            oninput={(e) => onDesktopSearch(e.currentTarget.value)}
            placeholder="Buscar artículos…"
            class="h-10 w-full rounded-md border border-line bg-white pl-10 pr-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
          />
        </label>
      </header>

      <!-- Escritorio: split-view 2 paneles (lista + lector). Móvil: lista o lector a pantalla completa. -->
      <div class="flex min-h-0 flex-1 overflow-hidden">
        <section class="min-h-0 w-full shrink-0 overflow-hidden md:w-[440px] md:border-r md:border-line lg:w-[488px] {reader.item ? 'hidden md:block' : 'block'}">
          <InboxList />
        </section>
        <section class="min-h-0 flex-1 overflow-hidden {reader.item ? 'block' : 'hidden md:block'}">
          <Reader />
        </section>
      </div>
    {/if}
  </main>
</div>
