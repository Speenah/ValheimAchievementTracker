<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, desc, actions }: { title: string; desc: string; actions?: Snippet } = $props();
</script>

<div class="d-head"><div><h2>{title}</h2><div class="desc">{desc}</div></div>{#if actions}<div class="actions">{@render actions()}</div>{/if}</div>
