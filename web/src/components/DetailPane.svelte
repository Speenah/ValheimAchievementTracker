<script lang="ts">
  import { model } from '../lib/model.svelte';
  import { prefs } from '../lib/view.svelte';
  import AchDetail from './detail/AchDetail.svelte';
  import BiomeDetail from './detail/BiomeDetail.svelte';
</script>

<section class="detail-pane">
  {#if !model.state || !model.idx}
    <div class="empty">Pick an achievement on the left.</div>
  {:else if prefs.listMode === 'biome'}
    <BiomeDetail />
  {:else}
    <AchDetail />
  {/if}
</section>
