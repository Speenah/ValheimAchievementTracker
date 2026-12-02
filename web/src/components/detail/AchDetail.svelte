<script lang="ts">
  import { model } from '../../lib/model.svelte';
  import { prefs } from '../../lib/view.svelte';
  import AchView from './AchView.svelte';

  const a = $derived(prefs.selected ? model.idx.byId[prefs.selected] : undefined);
</script>

{#if a}<AchView {a} />{:else}<div class="empty">Pick an achievement on the left.</div>{/if}
