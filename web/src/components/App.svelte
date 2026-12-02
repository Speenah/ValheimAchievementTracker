<script lang="ts">
  import Banner from './Banner.svelte';
  import DetailPane from './DetailPane.svelte';
  import Header from './Header.svelte';
  import ListPane from './ListPane.svelte';
  import SidePane from './SidePane.svelte';
</script>

<Header />
<Banner />
<main class="layout">
  <ListPane />
  <DetailPane />
  <SidePane />
</main>
