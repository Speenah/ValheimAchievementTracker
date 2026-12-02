<script lang="ts">
  import { cardChips } from '../../lib/chips';
  import { justProgressed } from '../../lib/feed.svelte';
  import { flash } from '../../lib/flash';
  import { fmt } from '../../lib/format';
  import { model, type ReqItem } from '../../lib/model.svelte';
  import { KIND_LABEL, killMod, reqTitle, reqValue, wikiTok } from '../../lib/progress';
  import type { CardAch } from '../../lib/reqGroups';
  import { hasSources } from '../../lib/sources';
  import Chip from '../Chip.svelte';
  import WikiLink from '../WikiLink.svelte';
  import ReadyBadge from './ReadyBadge.svelte';
  import Sources from './Sources.svelte';

  const MOD_TIP = 'Added by this mod. The game still requires it while the mod is installed.';
  // The running count behind a best-ever stat (days survived since your last death, for The Survivor).
  const CURRENT_TIP = 'Your current run: it restarts at 0 when you die, and only mornings you see in game count. ' +
    'The count on the right is your best run, which is what the achievement needs.';

  let { a, x }: { a: CardAch; x: ReqItem } = $props();
  const r = $derived(x.r);
  const key = $derived(a.i + ':' + x.i);
  const need = $derived(r[2]);
  const wiki = $derived(wikiTok(r));
  const suffix = $derived(r[0] === 'kill' ? killMod(r[4]) : '');
  const chips = $derived(cardChips(r, a.biomes[x.i]));
  const mod = $derived(model.idx.modded.get(r[1]));
  const now = $derived(model.state.current?.[r[1]]);
  const blocked = $derived(!x.ok && x.raw != null && x.raw > x.have);
  const src = $derived(!x.ok && (blocked || hasSources(r, x.route)));
</script>

<div class={['req', x.ok && 'met']} {@attach flash(justProgressed(key))}>
  <div class="req-top"><span class="check">{x.ok ? '✓' : ''}</span><span class="req-name">{#if wiki}<WikiLink tok={wiki} />{suffix}{:else}{reqTitle(r)}{/if}</span><span class="req-kind">{KIND_LABEL[r[0]] || r[0]}</span>{#if mod}<span class="modtag" title={MOD_TIP}>{mod}</span>{/if}{#if chips.length}<span class="biomes">{#each chips as c (c.text)}<Chip kind="biome" tone={c.tone} tip={c.tip}>{c.text}</Chip>{/each}</span>{/if}{#if !x.ok}<ReadyBadge {x} />{/if}{#if x.alsoAt}<span class="also">also at {x.alsoAt}</span>{/if}{#if !x.ok && now != null}<span class="current" title={CURRENT_TIP}>now {fmt(now)}/{fmt(need)}</span>{/if}<span class="req-val">{reqValue(r[0], x.have, need, x.ok)}</span></div>
  {#if src}
    <div class="src">
      {#if blocked && a.diff === 'Any'}<div class="note bad">Recorded {fmt(x.raw!)}× in raw stats but not for achievements. The game blocked credit (cheat flag, or a mod setting).</div>{/if}
      {#if blocked && a.diff !== 'Any'}<div class="note">Done {fmt(x.raw!)}× on other difficulties; only {a.diff} worlds count.</div>{/if}
      <Sources {r} path={'r' + a.i + '_' + x.i + (x.route || '')} route={x.route} />
    </div>
  {/if}
</div>
