<script lang="ts">
  import { model } from '../lib/model.svelte';
  import { detailHtml } from '../render/detail';
</script>

<section class="detail-pane">
  {#if model.state && model.idx}{@html detailHtml()}{:else}<div class="empty">Pick an achievement on the left.</div>{/if}
</section>
