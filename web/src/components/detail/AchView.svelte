<script lang="ts">
  import { met } from '../../lib/gameEnums';
  import { model, type Ach, type ReqItem } from '../../lib/model.svelte';
  import { progressOf } from '../../lib/progress';
  import { prefs, toggleHidden, togglePin } from '../../lib/view.svelte';
  import Button from '../Button.svelte';
  import Chip from '../Chip.svelte';
  import ProgressBar from '../ProgressBar.svelte';
  import AvailLine from './AvailLine.svelte';
  import DetailHead from './DetailHead.svelte';
  import DoneSection from './DoneSection.svelte';
  import GroupControls from './GroupControls.svelte';
  import ReqList from './ReqList.svelte';
  import SectionHead from './SectionHead.svelte';
  import ShoppingList from './ShoppingList.svelte';

  const MOD_TIP = 'Added by this mod. The game still requires it while the mod is installed.';

  let { a }: { a: Ach } = $props();
  const p = $derived(progressOf(a));
  const items = $derived.by((): ReqItem[] => {
    const st = model.state.ach[a.i], vals = st[1], raw = st[2] || {};
    return a.reqs.map((r, i) => ({ r, i, have: vals[i] ?? 0, raw: raw[i], ok: met(r[3], vals[i] ?? 0, r[2]) }));
  });
  const todo = $derived(items.filter((x) => !x.ok));
  const done = $derived(items.filter((x) => x.ok));
  const byMod = $derived.by(() => {
    const m: Record<string, number> = {};
    for (const r of a.reqs) { const mod = model.idx.modded.get(r[1]); if (mod) m[mod] = (m[mod] || 0) + 1; }
    return Object.entries(m);
  });
  const pin = $derived(prefs.pinned.has(a.id));
  const hid = $derived(prefs.hidden.has(a.id));
</script>

<DetailHead title={a.name} desc={a.desc}>
  {#snippet actions()}{#if !hid}<Button on={pin} onclick={() => togglePin(a.id)}>{pin ? '★ Pinned' : '☆ Pin'}</Button>{/if}<Button on={hid} tip={hid ? 'Show it in the lists again' : 'Leave it out of the lists and the By-biome view'} onclick={() => toggleHidden(a.id)}>{hid ? 'Hidden · Unhide' : 'Hide'}</Button>{/snippet}
</DetailHead>
<div class="tags">{#if p.unlocked}<Chip kind="tag" tone="good">Unlocked</Chip>{/if}<Chip kind="tag">{a.cat}</Chip>{#if a.diff !== 'Any'}<Chip kind="tag" tone="warn">Needs {a.diff} difficulty</Chip>{/if}{#if a.secret}<Chip kind="tag">Secret</Chip>{/if}{#if a.lenient}<Chip kind="tag">Build credit is lenient</Chip>{/if}{#each byMod as [m, n] (m)}<Chip kind="tag" tone="mod" tip={MOD_TIP}>{n} from {m}</Chip>{/each}</div>
<ProgressBar big frac={p.frac} />
<div class="d-sub"><span>{p.label} requirements met</span><span>{todo.length} left</span></div>
{#if todo.length > 1 && todo.some((x) => x.r[0] === 'craft' || x.r[0] === 'piece')}<ShoppingList {todo} />{/if}
<SectionHead title="Still needed" count={todo.length}><GroupControls list={todo} /></SectionHead>
<AvailLine list={todo} />
{#if todo.length}<ReqList {a} list={todo} which="todo" />{:else}<div class="muted">All requirements met.</div>{/if}
<DoneSection count={done.length}><ReqList {a} list={done} which="done" /></DoneSection>
