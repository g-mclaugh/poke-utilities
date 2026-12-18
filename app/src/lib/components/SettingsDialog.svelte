<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Dex } from '#lib/dex/dex.svelte';
  import Dialog from './Dialog.svelte';
  import { shinyDefault, trainerName } from '#lib/collection/store';
  /** `dex` adds the dex's own options; `children` adds the page's own section (the collection's backup buttons). */
  let { onclose, dex, children }: { onclose: () => void; dex?: Dex; children?: Snippet } = $props();
</script>

<Dialog title="Settings" {onclose} width={440}>
  <h2>Settings</h2>
  <p class="note">These are shared by My collection and My dex, and saved in this browser.</p>
  <label class="fld">Trainer name (your OT tag)
    <input type="text" maxlength="12" autocomplete="nickname" placeholder="e.g. Ash" bind:value={$trainerName} />
    <small>Filled in as the original trainer on new collection entries. It also goes on shared dex pictures.</small>
  </label>
  <label class="ck"><input type="checkbox" bind:checked={$shinyDefault} /> New collection entries are shiny (off = regular)</label>
  {#if dex}
    <h3 class="sh">My dex</h3>
    <label class="ck"><input type="checkbox" checked={dex.natRegional} onchange={(e) => { dex.natRegional = e.currentTarget.checked; dex.saveUi(); }} /> National Dex: a regional form (Alolan Persian) can fill a slot when you have no regular one</label>
    <label class="fld">Shiny-only copies in a regular dex
      <select value={dex.regShiny} onchange={(e) => { dex.regShiny = e.currentTarget.value as 'show' | 'count' | 'off'; dex.saveUi(); }}>
        <option value="show">Count them and show the shiny</option>
        <option value="count">Count them, show the regular picture</option>
        <option value="off">Do not count them</option>
      </select>
    </label>
  {/if}
  {@render children?.()}
  <div class="row"><button type="button" class="pill" onclick={onclose}>Done</button></div>
</Dialog>

<style>
  .sh { margin: 18px 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); }
  select { padding: 10px 14px; border-radius: 12px; border: 0; background: rgba(255,255,255,.08); color: var(--txt); font: inherit; font-size: 14px; text-transform: none; letter-spacing: 0; font-weight: 400; }
  h2 { margin: 0 0 6px; font-size: 20px; }
  .note { color: var(--mut); font-size: 13px; margin: 0 0 14px; }
  .fld { display: grid; gap: 5px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); font-weight: 700; margin-bottom: 14px; }
  .fld input { padding: 10px 14px; border-radius: 12px; border: 0; background: rgba(255,255,255,.08); color: var(--txt); font: inherit; font-size: 15px; text-transform: none; letter-spacing: 0; font-weight: 400; }
  .fld small { text-transform: none; letter-spacing: 0; font-weight: 400; font-size: 12px; }
  .ck { display: flex; gap: 8px; align-items: center; font-size: 14px; margin-bottom: 16px; }
  .row { display: flex; justify-content: flex-end; margin-top: 18px; }
  .pill { padding: 8px 18px; border-radius: 999px; border: 0; background: var(--acc); color: #fff; font: inherit; cursor: pointer; }
</style>
