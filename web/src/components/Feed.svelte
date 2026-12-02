<script lang="ts">
  import { feed } from '../lib/feed.svelte';
  import { fmt } from '../lib/format';
</script>

<ul class="feed">
  {#each feed as e, i (i)}
    <li><span class="t">{e.t0 === e.t ? e.t : e.t0 + '–' + e.t}</span>{#if e.unlock}<span class="unlock">★ {e.label}</span>{:else}{e.label + (e.delta !== 1 ? ' +' + fmt(e.delta) : '') + (e.nowMet ? ' ✓' : '')}{#if e.achs.length}<div class="a">{e.achs.join(', ')}</div>{/if}{/if}</li>
  {:else}
    <li class="muted">Progress you make in game shows up here.</li>
  {/each}
</ul>
