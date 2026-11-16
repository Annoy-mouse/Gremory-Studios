<script lang="ts">
  let { size = 32 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
  <defs>
    <linearGradient id="gs-logo" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff6b81" />
      <stop offset="1" stop-color="#b3213d" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="30" height="30" rx="9" fill="url(#gs-logo)" />
  <path
    d="M21.5 11.2A7 7 0 1 0 23 16h-6.2"
    fill="none"
    stroke="#fff"
    stroke-width="3"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>
