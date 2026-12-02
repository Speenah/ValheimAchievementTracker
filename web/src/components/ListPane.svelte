<script lang="ts">
  import { model } from '../lib/model.svelte';
  import { prefs, save, view, type Filter } from '../lib/view.svelte';
  import AchList from './list/AchList.svelte';
  import BiomeList from './list/BiomeList.svelte';
  import Segmented from './Segmented.svelte';

  type ListMode = typeof prefs.listMode;

  const MODES: { value: ListMode; label: string }[] = [{ value: 'ach', label: 'By achievement' }, { value: 'biome', label: 'By biome' }];
  const FILTERS: { value: Filter; label: string; tip?: string }[] = [
    { value: 'todo', label: 'To do' }, { value: 'pinned', label: 'Pinned' }, { value: 'done', label: 'Done' }, { value: 'all', label: 'All' },
    { value: 'hidden', label: 'Hidden', tip: 'Achievements you hid' },
  ];

  function setMode(m: ListMode) { prefs.listMode = m; save('listMode', m); view.showDone = false; }
  function setFilter(f: Filter) { prefs.filter = f; save('filter', f); }
</script>

<aside class="list-pane">
  <div class="controls">
    <Segmented options={MODES} value={prefs.listMode} onchange={setMode} />
    <input type="search" placeholder={prefs.listMode === 'biome' ? 'Search requirements or achievements…' : 'Search achievements or items…'} autocomplete="off" bind:value={view.search}>
    <Segmented options={FILTERS} value={prefs.filter} onchange={setFilter} />
  </div>
  <ul class="ach-list" role="listbox" aria-label={prefs.listMode === 'biome' ? 'Biomes' : 'Achievements'}>
    {#if model.state && model.idx}{#if prefs.listMode === 'biome'}<BiomeList />{:else}<AchList />{/if}{/if}
  </ul>
</aside>
