<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, children }: { title: string; children: Snippet } = $props();
</script>

<div class="card">
  <h2>{title}</h2>
  {@render children()}
</div>
