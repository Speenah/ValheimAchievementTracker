<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, count, children }: { title: string; count: number | string; children?: Snippet } = $props();
</script>

<div class="section-h"><h3>{title}</h3><span class="ct">{count}</span>{@render children?.()}</div>
