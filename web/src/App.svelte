<script lang="ts">
  import { reloadInbox } from './lib/inbox/inbox.svelte'
  import { nav } from './lib/nav/nav.svelte'
  import { connectEvents } from './lib/events'
  import InboxList from './lib/inbox/InboxList.svelte'
  import Nav from './lib/nav/Nav.svelte'
  import SourceList from './lib/sources/SourceList.svelte'
  import Reader from './lib/reader/Reader.svelte'
  import { reader } from './lib/reader/reader.svelte'

  // Al crear el componente, abre la conexión de eventos. El valor devuelto es la limpieza.
  $effect(() => connectEvents())

  // Recarga al cambiar de pestaña (y en la carga inicial).
  $effect(() => {
    reloadInbox(nav.view)
  })
</script>

<div class="flex min-h-dvh flex-col md:flex-row">
  <Nav />

  <main class="flex-1 pb-16 md:pb-0">
    <header class="border-b border-line px-4 py-3 md:hidden">
      <h1 class="text-lg font-semibold text-ink">Feed</h1>
    </header>

    {#if reader.item}
      <Reader />
    {:else if nav.view === 'fuentes'}
      <SourceList />
    {:else}
      <InboxList />
    {/if}
  </main>
</div>
