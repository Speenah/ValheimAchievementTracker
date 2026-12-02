<script lang="ts">
  import Card from './Card.svelte';
  import Feed from './Feed.svelte';
  import NearbyStations from './NearbyStations.svelte';
</script>

<aside class="side-pane">
  <Card title="Nearby stations"><NearbyStations /></Card>
  <Card title="Recent progress"><Feed /></Card>
</aside>
