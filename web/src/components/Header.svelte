<script lang="ts">
  import { model } from '../lib/model.svelte';
  import { progressOf } from '../lib/progress';
  import { prefs } from '../lib/view.svelte';

  const unlocked = $derived(model.state && model.idx ? model.idx.achs.filter((a) => progressOf(a).unlocked).length : null);
</script>

<header class="top">
  <div class="brand">
    <span class={['dot', model.live === true && 'live', model.live === false && 'off']} title="Connection"></span>
    <h1>Achievement Tracker</h1>
  </div>
  <div class="who">
    {#if model.offline != null}{model.offline}{:else}{model.state.player} <span class="muted">in</span> {model.state.world} <span class="muted">· world difficulty {model.state.currentDiff} · updated {model.state.time}</span>{/if}
  </div>
  <div class="summary">
    {#if unlocked != null}<b>{unlocked}</b> of {model.idx.achs.length} unlocked{prefs.hidden.size ? ' · ' + prefs.hidden.size + ' hidden' : ''}{/if}
  </div>
</header>
