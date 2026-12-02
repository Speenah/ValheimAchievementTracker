<script lang="ts">
  import type { Snippet } from 'svelte';

  let { on = false, small = false, disabled = false, tip, onclick, children }:
    { on?: boolean; small?: boolean; disabled?: boolean; tip?: string; onclick?: () => void; children: Snippet } = $props();
</script>

<button class={['btn', small && 'small', on && 'on']} {disabled} title={tip} {onclick}>{@render children()}</button>
