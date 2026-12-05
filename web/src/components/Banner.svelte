<script lang="ts">
  import { model } from '../lib/model.svelte';

  const HELP = 'https://github.com/Speenah/ValheimAchievementTracker/wiki/Achievements-blocked';
  const cheat = $derived(model.offline == null ? model.state?.cheat : null);
  const why = $derived(!cheat ? '' : cheat.usedCheats ? ' (cheats used)' : cheat.cheatedItem ? ' (cheated item in inventory)'
    : cheat.modded ? ' (modded game)' : '');
</script>

{#if cheat && !cheat.canGet}
  <div class="banner bad">Achievements blocked{why}. <a href={HELP} target="_blank" rel="noopener">How to fix</a></div>
{/if}
