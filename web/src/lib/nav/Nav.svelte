<script lang="ts">
  import { nav, go, VIEWS } from './nav.svelte'
</script>

<!-- Escritorio: sidebar. -->
<nav class="hidden w-60 shrink-0 flex-col gap-1 border-r border-line bg-canvas p-4 md:flex">
  <h1 class="mb-4 text-lg font-semibold text-ink">Feed</h1>
  {#each VIEWS as v (v.id)}
    <button
      class="rounded-md px-3 py-2 text-left text-sm {nav.view === v.id ? 'bg-surface font-medium text-ink' : 'text-ink-2 hover:bg-surface'}"
      onclick={() => go(v.id)}
    >{v.label}</button>
  {/each}
</nav>

<!-- Móvil: barra inferior fija. -->
<nav class="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white md:hidden">
  {#each VIEWS as v (v.id)}
    <button
      class="flex-1 py-3 text-sm {nav.view === v.id ? 'font-medium text-ink' : 'text-muted'}"
      onclick={() => go(v.id)}
    >{v.label}</button>
  {/each}
</nav>
