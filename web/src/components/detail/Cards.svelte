<script lang="ts">
  import type { ReqItem } from '../../lib/model.svelte';
  import { sortCards, type CardAch } from '../../lib/reqGroups';
  import ReqCard from './ReqCard.svelte';

  let { a, xs }: { a: CardAch; xs: ReqItem[] } = $props();
  const sorted = $derived(sortCards(xs));
</script>

<div class="reqs">{#each sorted as x (x.i + ':' + (x.route || ''))}<ReqCard {a} {x} />{/each}</div>
