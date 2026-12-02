<script lang="ts">
  import { onActivate } from '../../lib/keys';
  import ProgressBar from '../ProgressBar.svelte';

  const READY_TIP = 'Requirements you have materials for (incl. nearby chests)';

  let { label, pin = false, ready, value, frac, done, sel, onselect }:
    { label: string; pin?: boolean; ready: number; value: string; frac: number; done: boolean; sel: boolean; onselect: () => void } = $props();
</script>

<li class={['ach-item', done && 'done', sel && 'sel']} role="option" aria-selected={sel} tabindex="0" onclick={onselect} onkeydown={onActivate(onselect)}><span class="nm">{#if pin}<span class="pin">★</span>{/if}{(pin ? ' ' : '') + label}</span><span class="pc">{#if ready}<span class="rc" title={READY_TIP}>{ready} ready</span>{/if}{(ready ? ' ' : '') + value}</span><ProgressBar {frac} /></li>
