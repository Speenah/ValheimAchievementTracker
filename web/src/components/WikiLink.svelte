<script lang="ts">
  import { name } from '../lib/model.svelte';

  let { tok }: { tok: string } = $props();
  const label = $derived(name(tok));
</script>

<a class="wiki" href="https://valheim.weirdgloop.org/w/{encodeURIComponent(label.replace(/ /g, '_'))}" target="_blank" rel="noopener" title="Open {label} on the wiki">{label}</a>
