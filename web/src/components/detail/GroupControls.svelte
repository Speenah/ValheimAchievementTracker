<script lang="ts">
  import { isMakeable } from '../../lib/crafting';
  import { model, type ReqItem } from '../../lib/model.svelte';
  import { sortLabel } from '../../lib/reqGroups';
  import { prefs, setGroupBy, setGroupSort, toggleFlag, type GroupBy } from '../../lib/view.svelte';
  import Button from '../Button.svelte';
  import Segmented from '../Segmented.svelte';

  const GROUPS: { value: GroupBy; label: string }[] = [{ value: 'station', label: 'By station' }, { value: 'category', label: 'By category' }, { value: 'none', label: 'Flat' }];

  let { list }: { list: Pick<ReqItem, 'r'>[] } = $props();
  const makeable = $derived(list.some((x) => isMakeable(x.r)));
  const many = $derived(list.length >= 2);
</script>

{#if makeable || many}
  <span class="grp-ctl">
    {#if many}<Segmented small options={GROUPS} value={prefs.groupBy} onchange={setGroupBy} />{/if}
    {#if makeable}
      {#if !model.state.avail}
        <Button small disabled tip="Equip a hammer/cultivator or stand at a workstation first, so the game can count your materials">Hide not craftable</Button>
      {:else}
        <Button small on={prefs.hideUncraftable} tip="Move items you lack the materials for (counting nearby chests) into a Not craftable section" onclick={() => toggleFlag('hideUncraftable')}>Hide not craftable</Button>
      {/if}
    {/if}
    {#if many && prefs.groupBy === 'station' && list.some((x) => x.r[0] === 'craft' || x.r[0] === 'food')}
      <Button small on={prefs.nestCat} tip="Split each station into categories" onclick={() => toggleFlag('nestCat')}>+ Categories</Button>
    {/if}
    {#if many && prefs.groupBy !== 'none'}
      <Segmented small options={[{ value: 'count', label: 'Most left' }, { value: 'name', label: sortLabel(list) }]} value={prefs.groupSort} onchange={setGroupSort} />
    {/if}
  </span>
{/if}
