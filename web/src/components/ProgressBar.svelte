<script lang="ts">
  let { frac, big = false }: { frac: number; big?: boolean } = $props();
</script>

<svelte:element this={big ? 'div' : 'span'} class={big ? 'big-bar' : 'bar'}><i style:width="{(frac * 100).toFixed(1)}%"></i></svelte:element>
