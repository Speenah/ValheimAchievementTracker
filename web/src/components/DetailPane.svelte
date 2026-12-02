<script lang="ts">
  import { model } from '../lib/model.svelte';
  import { detailHtml } from '../render/detail';
</script>

<section class="detail-pane">
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- renderers escape game text with esc(); goes away when the pane is a component -->
  {#if model.state && model.idx}{@html detailHtml()}{:else}<div class="empty">Pick an achievement on the left.</div>{/if}
</section>
