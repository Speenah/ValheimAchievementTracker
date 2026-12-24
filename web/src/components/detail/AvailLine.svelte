<script lang="ts">
  import { isMakeable, readyOf } from '../../lib/crafting';
  import { model, type ReqItem } from '../../lib/model.svelte';

  const SEP = ' · ';

  let { list }: { list: ReqItem[] } = $props();
  const av = $derived(model.state.avail);
  const n = $derived(list.filter((x) => readyOf(x.r)).length);
  const now = $derived(list.filter((x) => readyOf(x.r) === 'now').length);
</script>

{#if list.some((x) => isMakeable(x.r))}
  {#if !av}
    <div class="avail-line muted">Equip a hammer/cultivator or stand at a workstation to check what you can craft or build (counts nearby chests).</div>
  {:else}
    {const v = $derived(av.verify)}
    <div class="avail-line"><b>{n}</b> have materials, <b>{now}</b> makeable right here · checked {av.time} {av.station ? 'at ' + av.station + (av.level ? ' (level ' + av.level + ')' : '') : 'holding ' + av.tool}{av.chests >= 0 ? ' · ' + av.chests + ' chests counted' : ''}{#if v && v.mismatches}{SEP}<span class="note bad" title="Last: {v.last || ''}">{v.mismatches} of {v.checked} spot-checks disagreed with the game</span>{:else if v && v.checked}{SEP}<span title="Recipes re-checked with the game's own (mod-patched) check">{v.checked} spot-checks match the game</span>{/if}</div>
  {/if}
{/if}
