<script lang="ts">
  import { fmt } from '../lib/format';
  import { model, name } from '../lib/model.svelte';
  import Chip from './Chip.svelte';

  const SLOT_STATUS = ['', ' ready', ' burnt'];

  const stations = $derived((model.state?.stations || []).slice().sort((x, y) => x.dist - y.dist));
</script>

<div class="stations">
  {#each stations as s, i (i)}
    <div class="st">
      <div class="st-top"><b>{s.name}</b>{#if s.level}<span class="lvl">level {s.level}</span>{/if}<span class="d">{fmt(s.dist)} m</span></div>
      {#if s.type === 'cook'}
        <div class={['own', s.owner ? 'yes' : 'no']}>{s.owner ? '✓ You own it, so items taken off here count' : '✗ Owned by ' + (s.ownerName || 'another player') + ', so items taken off here count for them, not you'}</div>
        {#if s.slots?.length}
          <div class="slots">{#each s.slots as [item, status, label], k (k)}<Chip kind="slot" tone={'s' + status}>{(label || name(item)) + (SLOT_STATUS[status] ?? '')}</Chip>{/each}</div>
        {/if}
      {/if}
    </div>
  {:else}
    <div class="muted">Nothing within 30 m.</div>
  {/each}
</div>
