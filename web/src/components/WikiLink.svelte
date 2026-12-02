<script lang="ts">
  import { model, name } from '../lib/model.svelte';
  import { WIKI_FAMILIES, WIKI_PAGES } from '../lib/tables';

  let { tok }: { tok: string } = $props();
  const label = $derived(name(tok));
  const page = $derived(WIKI_PAGES[tok] ?? WIKI_FAMILIES.find(([re]) => re.test(label))?.[1] ?? label);
  const href = $derived('https://valheim.weirdgloop.org/w/Special:Search?search=' + encodeURIComponent(page));
</script>

{#if model.idx.modded.has(tok)}{label}{:else}<a class="wiki" {href} target="_blank" rel="noopener" title="Search the wiki for {page}">{label}<svg class="ext" viewBox="0 0 12 12" aria-hidden="true"><path d="M5 2H2v8h8V7M7 1h4v4M11 1 5.5 6.5" /></svg><span class="sr-only">, wiki, opens in a new tab</span></a>{/if}
