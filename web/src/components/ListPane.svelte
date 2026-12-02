<script lang="ts">
  import { model } from '../lib/model.svelte';
  import { prefs, save, view, type Filter } from '../lib/view.svelte';
  import { listHtml } from '../render/list';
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
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- renderers escape game text with esc(); goes away when the pane is a component -->
  <ul class="ach-list">{#if model.state && model.idx}{@html listHtml()}{/if}</ul>
</aside>
