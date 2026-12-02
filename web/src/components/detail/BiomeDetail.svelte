<script lang="ts">
  import { BIOME_DESC, BIOME_GROUPS } from '../../lib/biomes';
  import { biomeReqs, type BiomeReq } from '../../lib/lists';
  import { onActivate } from '../../lib/keys';
  import type { Ach } from '../../lib/model.svelte';
  import type { Which } from '../../lib/reqGroups';
  import { openAch, prefs } from '../../lib/view.svelte';
  import Chip from '../Chip.svelte';
  import CollapsibleGroup from '../CollapsibleGroup.svelte';
  import ProgressBar from '../ProgressBar.svelte';
  import Cards from './Cards.svelte';
  import DetailHead from './DetailHead.svelte';
  import DoneSection from './DoneSection.svelte';
  import SectionHead from './SectionHead.svelte';

  const g = $derived(prefs.selBiome && BIOME_GROUPS.includes(prefs.selBiome) ? prefs.selBiome : null);
  const xs = $derived(g ? biomeReqs().filter((x) => x.g === g) : []);
  const todo = $derived(xs.filter((x) => !x.ok));
  const done = $derived(xs.filter((x) => x.ok));
  const achCount = $derived(new Set(xs.map((x) => x.a)).size);

  // One collapsible section per achievement, most requirements left first.
  function byAch(list: BiomeReq[]): { a: Ach; reqs: BiomeReq[] }[] {
    const m: Record<string, { a: Ach; reqs: BiomeReq[] }> = {};
    for (const x of list) (m[x.a.id] ||= { a: x.a, reqs: [] }).reqs.push(x);
    return Object.values(m).sort((p, q) => (q.reqs.length - p.reqs.length) || p.a.name.localeCompare(q.a.name));
  }

  function open(e: Event, id: string) { e.stopPropagation(); openAch(id); }
</script>

{#snippet groups(list: BiomeReq[], which: Which)}
  {#each byAch(list) as { a, reqs } (a.id)}
    <CollapsibleGroup key={'biome:' + g + ':' + which + ':' + a.id} title={a.name} count={reqs.length}>
      {#snippet extra()}<span class="open-ach" role="link" tabindex="-1" title="Open this achievement" onclick={(e) => open(e, a.id)} onkeydown={onActivate(() => openAch(a.id))}>open →</span>{/snippet}
      <Cards {a} xs={reqs} />
    </CollapsibleGroup>
  {/each}
{/snippet}

{#if !g}
  <div class="empty">Pick a biome on the left.</div>
{:else}
  <DetailHead title={g} desc={BIOME_DESC[g] || 'Progress that can only be made in the ' + g + '.'} />
  <div class="tags"><Chip kind="tag">{achCount} achievement{achCount === 1 ? '' : 's'}</Chip></div>
  <ProgressBar big frac={xs.length ? done.length / xs.length : 0} />
  <div class="d-sub"><span>{done.length}/{xs.length} requirements met</span><span>{todo.length} left</span></div>
  <SectionHead title="Still needed" count={todo.length} />
  {#if todo.length}{@render groups(todo, 'todo')}{:else}<div class="muted">{xs.length ? 'All requirements met.' : 'Nothing here for this filter.'}</div>{/if}
  <DoneSection count={done.length}>{@render groups(done, 'done')}</DoneSection>
{/if}
