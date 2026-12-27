<script lang="ts">
  // Iconos en trazo (estilo Lucide, sin dependencia). Se ven en currentColor.
  export type IconName =
    | 'plus'
    | 'trash'
    | 'spinner'
    | 'eye'
    | 'eye-off'
    | 'inbox'
    | 'star'
    | 'sources'
    | 'search'
    | 'arrow-left'
    | 'arrow-right'
    | 'external-link'
    | 'more'
    | 'pause'
    | 'play'
    | 'chevron-right'
    | 'x'
    | 'podcast'

  let { name, class: cls = 'h-4 w-4', filled = false }: { name: IconName; class?: string; filled?: boolean } = $props()

  const paths: Record<IconName, string> = {
    plus: 'M5 12h14M12 5v14',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
    spinner: 'M21 12a9 9 0 1 1-6.2-8.55',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'eye-off': 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
    inbox: 'M4 4h16v12H4zM4 12h4l2 2h4l2-2h4',
    star: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
    sources: 'M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zM12 8v8M8 12h8',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
    'arrow-left': 'M19 12H5M12 19l-7-7 7-7',
    'arrow-right': 'M5 12h14M12 5l7 7-7 7',
    'external-link': 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
    play: 'M5 3l14 9-14 9V3z',
    'chevron-right': 'M9 18l6-6-6-6',
    x: 'M18 6L6 18M6 6l12 12',
    podcast: 'M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v1a7 7 0 0 1-14 0v-1M12 18v4',
  }
</script>

<svg
  class="{cls} {name === 'spinner' ? 'animate-spin' : ''}"
  viewBox="0 0 24 24"
  fill={filled ? 'currentColor' : 'none'}
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  focusable="false"
>
  <path d={paths[name]} />
</svg>
