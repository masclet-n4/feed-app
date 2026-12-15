<script lang="ts">
  // Placeholder mientras carga: barras grises con pulso.
  let { lines = 3, class: cls = '' }: { lines?: number; class?: string } = $props()
</script>

<div class="animate-pulse space-y-3 {cls}" aria-hidden="true">
  {#each Array.from({ length: lines }) as _, i (i)}
    <div class="h-4 rounded bg-surface" style="width: {100 - i * 12}%"></div>
  {/each}
</div>
