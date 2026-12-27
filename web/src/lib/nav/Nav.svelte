<script lang="ts">
  import { nav, go, VIEWS } from './nav.svelte'
  import Icon, { type IconName } from '../ui/Icon.svelte'

  const iconFor: Record<string, IconName> = {
    bandeja: 'inbox',
    podcasts: 'podcast',
    guardados: 'star',
    fuentes: 'sources',
  }
</script>

<!-- Escritorio: sidebar 238px fiel al Figcraft. -->
<nav class="hidden w-[238px] shrink-0 flex-col border-r border-line bg-canvas md:flex">
  <div class="flex items-center gap-2.5 px-6 py-6">
    <span class="h-7 w-7 shrink-0 rounded-md bg-ink" aria-hidden="true"></span>
    <span class="text-lg font-bold tracking-tight text-ink">Feed</span>
  </div>
  <div class="mt-4 flex flex-col gap-1 px-4">
    {#each VIEWS as v (v.id)}
      {@const active = nav.view === v.id}
      <button
        class="flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition {active ? 'font-bold text-ink' : 'text-muted hover:bg-surface hover:text-ink'}"
        onclick={() => go(v.id)}
      >
        <Icon name={iconFor[v.id]} class="h-4 w-4 shrink-0" />
        <span>{v.label}</span>
      </button>
    {/each}
  </div>
</nav>

<!-- Móvil: barra inferior fija 74px. -->
<nav class="fixed inset-x-0 bottom-0 z-20 flex min-h-[74px] border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
  {#each VIEWS as v (v.id)}
    {@const active = nav.view === v.id}
    <button
      class="flex flex-1 flex-col items-center justify-center gap-1 text-xs transition {active ? 'font-bold text-ink' : 'text-muted'}"
      onclick={() => go(v.id)}
    >
      <Icon name={iconFor[v.id]} class="h-4 w-4" />
      <span>{v.label}</span>
    </button>
  {/each}
</nav>
