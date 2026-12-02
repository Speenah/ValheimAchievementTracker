<script lang="ts">
  import type { Snippet } from 'svelte';

  // kind is the chip's style (slot, tag, biome, mat, ...); tone is its state within that style.
  let { kind, tone, tip, children }: { kind: string; tone?: string; tip?: string; children: Snippet } = $props();
</script>

<span class={[kind, tone]} title={tip}>{@render children()}</span>
