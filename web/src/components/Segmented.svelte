<script lang="ts" generics="T extends string">
  interface Option { value: T; label: string; tip?: string }
  let { options, value, small = false, onchange }: { options: Option[]; value: T; small?: boolean; onchange: (value: T) => void } = $props();
</script>

<div class={['seg', small && 'small']}>
  {#each options as o (o.value)}
    <button class={{ on: o.value === value }} title={o.tip} onclick={() => onchange(o.value)}>{o.label}</button>
  {/each}
</div>
