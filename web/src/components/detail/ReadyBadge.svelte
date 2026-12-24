<script lang="ts">
  import { chestCount, lockInfo, nearbyStation, readyOf, readyOfX, stationOf } from '../../lib/crafting';
  import { fmt } from '../../lib/format';
  import { model, name, type ReqItem } from '../../lib/model.svelte';

  const LOCK_TIP = 'The game unlocks a recipe once you have picked up each of its materials and seen its station at the needed level';

  let { x }: { x: ReqItem } = $props();
  const r = $derived(x.r);

  const lockParts = $derived.by(() => {
    const l = lockInfo(r);
    if (!l) return null;
    const parts = l.missing.map((tok) => {
      const inChests = chestCount(tok), carried = model.state.inv[tok] || 0;
      const d = model.state.chestDist?.[tok];
      return 'pick up ' + name(tok) + (inChests && !carried ? ' (one is in a nearby chest' + (d != null ? ', ' + fmt(d) + ' m' : '') + ')' : '');
    });
    if (l.level) parts.push('build ' + name(l.station) + ' to level ' + l.level);
    return parts;
  });
  const where = $derived(stationOf(r));
  const cook = $derived(x.route === 'cook' ? model.idx.cookBy[r[5] || r[1]]?.[0] : undefined);
  const near = $derived(cook && nearbyStation(name(cook.station)));
</script>

{#if x.route === 'cook'}
  {const st = $derived(readyOfX(x))}
  {#if st === 'now' && cook}
    <span class="ready now">✓ Can load here</span>{#if near && !near.owner}<span class="ready locked">owned by {near.ownerName || 'another player'}, will not count for you</span>{/if}
  {:else if st && cook}
    <span class="ready mats">Have {name(cook.from)} · go to {name(cook.station)}</span>
  {/if}
{:else if lockParts}
  <span class="ready locked" title={LOCK_TIP}>🔒 Locked{lockParts.length ? ' · ' + lockParts.join(', ') : ''}</span>
{:else if readyOf(r) === 'now'}
  <span class="ready now">{r[0] === 'piece' ? '✓ Can build now' : '✓ Can craft here'}</span>
{:else if readyOf(r) === 'mats'}
  <span class="ready mats" title="Materials are in your inventory or nearby chests">Materials ready{r[0] === 'piece' ? (where.name.startsWith('No station') ? '' : ' · needs ' + where.name + ' nearby') : ' · go to ' + where.name + (where.level > 1 ? ' lvl ' + where.level : '')}</span>
{/if}
