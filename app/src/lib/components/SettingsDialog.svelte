<script lang="ts">
  import Dialog from './Dialog.svelte';
  import { shinyDefault, trainerName } from '#lib/collection/store';
  let { onclose }: { onclose: () => void } = $props();
</script>

<Dialog title="Settings" {onclose} width={440}>
  <h2>Settings</h2>
  <p class="note">These are shared by My collection and My dex, and saved in this browser.</p>
  <label class="fld">Trainer name (your OT tag)
    <input type="text" maxlength="12" autocomplete="nickname" placeholder="e.g. Ash" bind:value={$trainerName} />
    <small>Filled in as the original trainer on new collection entries. It also goes on shared dex pictures.</small>
  </label>
  <label class="ck"><input type="checkbox" bind:checked={$shinyDefault} /> New collection entries are shiny (off = regular)</label>
  <div class="row"><button type="button" class="pill" onclick={onclose}>Done</button></div>
</Dialog>

<style>
  h2 { margin: 0 0 6px; font-size: 20px; }
  .note { color: var(--mut); font-size: 13px; margin: 0 0 14px; }
  .fld { display: grid; gap: 5px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); font-weight: 700; margin-bottom: 14px; }
  .fld input { padding: 10px 14px; border-radius: 12px; border: 0; background: rgba(255,255,255,.08); color: var(--txt); font: inherit; font-size: 15px; text-transform: none; letter-spacing: 0; font-weight: 400; }
  .fld small { text-transform: none; letter-spacing: 0; font-weight: 400; font-size: 12px; }
  .ck { display: flex; gap: 8px; align-items: center; font-size: 14px; margin-bottom: 16px; }
  .row { display: flex; justify-content: flex-end; }
  .pill { padding: 8px 18px; border-radius: 999px; border: 0; background: var(--acc); color: #fff; font: inherit; cursor: pointer; }
</style>
