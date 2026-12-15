<script lang="ts">
  // Iconos en trazo (estilo Lucide, sin dependencia). Se ven en currentColor.
  type Name = 'plus' | 'trash' | 'spinner' | 'eye' | 'eye-off'
  let { name, class: cls = 'h-4 w-4' }: { name: Name; class?: string } = $props()

  const paths: Record<Name, string> = {
    plus: 'M5 12h14M12 5v14',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
    spinner: 'M21 12a9 9 0 1 1-6.2-8.55',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'eye-off': 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  }
</script>

<svg
  class="{cls} {name === 'spinner' ? 'animate-spin' : ''}"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={paths[name]} />
</svg>
