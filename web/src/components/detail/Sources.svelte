<script lang="ts">
  import { humanize } from '../../lib/format';
  import { model, name, type Route } from '../../lib/model.svelte';
  import { creatureEvents } from '../../lib/reqGroups';
  import { makeRows } from '../../lib/sources';
  import { openAch } from '../../lib/view.svelte';
  import type { Req } from '../../lib/types';
  import Button from '../Button.svelte';
  import WikiLink from '../WikiLink.svelte';
  import MakeRows from './MakeRows.svelte';
  import MatRow from './MatRow.svelte';

  // Where and how to satisfy a requirement. lib/sources.ts hasSources says whether this renders anything.
  let { r, path, route }: { r: Req; path: string; route?: Route } = $props();
  const kind = $derived(r[0]), key = $derived(r[1]), tok = $derived(r[5] || r[1]);
</script>

{#if kind === 'craft'}
  {#if makeRows(tok, path, 0, route).length}
    <MakeRows {tok} {path} forCraft {route} />
  {:else}
    <div class="muted">No recipe or cooking station in this game makes it.</div>
  {/if}
{:else if kind === 'food'}
  <MakeRows {tok} {path} {route} />
{:else if kind === 'piece'}
  {#each model.idx.piecesBy[key] || [] as p (p.prefab)}
    <div class="src-row"><span class="station">{name(p.tool)}</span><span class="arrow">›</span>{humanize(p.cat)}{#if p.station}<span class="muted">· near</span><span class="station">{name(p.station)}</span>{/if}</div>
    <MatRow mats={p.mats} path={path + 'p'} />
  {:else}
    <div class="muted">Not in any build menu right now.</div>
  {/each}
{:else if kind === 'pickup'}
  {@const by = model.catalog.drops[tok]}
  {#if by?.length}<div class="src-row"><span class="muted">Dropped by</span>{#each by as c (c)}<span class="mat"><WikiLink tok={c} /></span>{/each}</div>{/if}
  <MakeRows {tok} {path} />
  {#if model.state.inv[tok]}<div class="src-row muted">You are carrying {model.state.inv[tok]}.</div>{/if}
{:else if kind === 'pickable'}
  {@const at = model.catalog.pickables[key]}
  {#if at?.length}<div class="src-row"><span class="muted">Harvest from</span>{#each at as c (c)}<span class="mat"><WikiLink tok={c} /></span>{/each}</div>{/if}
{:else if kind === 'other'}
  {@const o = model.idx.byId[key]}
  {#if o}<div class="src-row"><Button onclick={() => openAch(o.id)}>Open {o.name} →</Button></div>{/if}
{:else if kind === 'kill'}
  {@const c = creatureEvents(key)}
  {#if c.how}<div class="src-row muted">{c.how}</div>{/if}
  {#if c.events.length}<div class="src-row muted">{c.only ? 'Only from: ' : 'Also from: '}{c.events.join(', ')}</div>{/if}
{:else if kind === 'worldkey'}
  <div class="muted">World progress key <code>{key}</code>, usually set by beating a boss.</div>
{/if}
