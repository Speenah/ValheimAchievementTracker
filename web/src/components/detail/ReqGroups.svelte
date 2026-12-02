<script lang="ts">
  import { fmt } from '../../lib/format';
  import type { ReqItem } from '../../lib/model.svelte';
  import { groupsAt, type CardAch, type Level } from '../../lib/reqGroups';
  import CollapsibleGroup from '../CollapsibleGroup.svelte';
  import Cards from './Cards.svelte';
  import ReqGroups from './ReqGroups.svelte';

  // Sections at levels[depth] (station, category), with the next level's sections or the cards inside.
  let { a, list, levels, depth = 0, keyPrefix }: { a: CardAch; list: ReqItem[]; levels: Level[]; depth?: number; keyPrefix: string } = $props();
  const groups = $derived(groupsAt(list, levels, depth, keyPrefix));
</script>

{#if !groups}
  <Cards {a} xs={list} />
{:else}
  {#each groups as g (g.key)}
    <CollapsibleGroup key={g.key} title={g.name} count={g.items.length} sub={depth > 0}>
      {#snippet extra()}{#if g.maxLvl > 1}<span class="lvl">up to level {g.maxLvl}</span>{/if}{#if g.near}<span class="near">nearby{g.near.level ? ', level ' + g.near.level : ''} · {fmt(g.near.dist)} m</span>{/if}{/snippet}
      {#if depth === levels.length - 1}<Cards {a} xs={g.items} />{:else}<ReqGroups {a} list={g.items} {levels} depth={depth + 1} keyPrefix={g.key} />{/if}
    </CollapsibleGroup>
  {/each}
{/if}
