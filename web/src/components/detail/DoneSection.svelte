<script lang="ts">
  import type { Snippet } from 'svelte';
  import { view } from '../../lib/view.svelte';
  import Button from '../Button.svelte';
  import SectionHead from './SectionHead.svelte';

  let { count, children }: { count: number; children: Snippet } = $props();
</script>

{#if count}
  <SectionHead title="Done" {count}><Button onclick={() => (view.showDone = !view.showDone)}>{view.showDone ? 'Hide' : 'Show'}</Button></SectionHead>
  {#if view.showDone}{@render children()}{/if}
{/if}
