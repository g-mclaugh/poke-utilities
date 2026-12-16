<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import type { RoomLink } from './room.svelte';

  let { link }: { link: RoomLink } = $props();
  let open = $state(false);
  let code = $state('');
  let slot = $state<string>('watch');
  const on = $derived(link.status !== 'off');
  function join() { link.join(code, slot === 'watch' ? null : Number(slot)); if (link.code) { try { sessionStorage.setItem('dmax.room', JSON.stringify({ code: link.code, slot })); } catch { /* private mode */ } } }
  function leave() { link.leave(); try { sessionStorage.removeItem('dmax.room'); } catch { /* ignore */ } }
  onMount(() => {
    // a shared link (?room=ABCDE) or the room this tab was in before a refresh
    const q = page.url.searchParams.get('room');
    let saved: { code?: string; slot?: string } | null = null;
    try { saved = JSON.parse(sessionStorage.getItem('dmax.room') || 'null'); } catch { /* ignore */ }
    const c = q || saved?.code; if (!c) return;
    code = c.toUpperCase(); if (saved?.slot) slot = saved.slot;
    open = true; join();
  });
</script>

<section class="dm-card">
  <div class="dm-row">
    <h3 style="margin:0">Room</h3>
    {#if on}
      <span class="dm-note">{link.status === 'live' ? 'Live' : link.status === 'lost' ? 'Reconnecting…' : 'Connecting…'} · code <b>{link.code}</b></span>
      <button type="button" class="dm-btn sm" style="margin-left:auto" onclick={leave}>Leave</button>
    {:else}
      <span class="dm-note">Follow a raid party: the map, fight and teammates fill in from whoever is running the console.</span>
      <button type="button" class="dm-btn sm" style="margin-left:auto" aria-expanded={open} onclick={() => (open = !open)}>{open ? 'Close' : 'Join a room'}</button>
    {/if}
  </div>
  {#if open && !on}
    <div class="dm-row" style="margin-top:10px">
      <input bind:value={code} maxlength="5" placeholder="CODE" aria-label="Room code" autocapitalize="characters" style="width:7em;font:inherit;letter-spacing:.2em;text-transform:uppercase" />
      <select bind:value={slot} aria-label="Which player are you">
        <option value="watch">Just watching</option>
        {#each [0, 1, 2, 3] as n}<option value={String(n)}>I am player {n + 1}</option>{/each}
      </select>
      <button type="button" class="dm-btn sm" onclick={join}>Join</button>
    </div>
  {/if}
  {#if link.error}<p class="dm-note" style="margin:8px 0 0;color:var(--bad, #ff8b8b)">{link.error}</p>{/if}
</section>
