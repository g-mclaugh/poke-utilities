<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  // This page moved into the Locator
  const to = `${resolve('/locator', {})}?game=pla&mode=outbreaks`;
  $effect(() => { goto(to, { replaceState: true }); });
</script>

<svelte:head>
  <title>Moved to the Locator · PokéUtilities</title>
  <meta http-equiv="refresh" content="0; url={to}" />
</svelte:head>

<div class="page" style="padding:18px;max-width:980px;margin:0 auto"><div class="note">This page is now part of the <a href={to}>Locator</a>. Taking you there…</div></div>
