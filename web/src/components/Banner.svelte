<script lang="ts">
  import { model } from '../lib/model.svelte';

  const cheat = $derived(model.offline == null ? model.state?.cheat : null);
  const why = $derived(!cheat ? '' : cheat.usedCheats ? ' (this character has used cheats)' : cheat.cheatedItem ? ' (a cheat-flagged item is in your inventory)'
    : cheat.modded ? ' (modded game; check AchievementProgress\'s KeepAchievementsWithMods)' : '');
</script>

{#if cheat && !cheat.canGet}
  <div class="banner bad">The game says achievements cannot progress right now{why}. Only raw stats are being recorded.</div>
{/if}
