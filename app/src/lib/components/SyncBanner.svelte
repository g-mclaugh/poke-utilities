<script lang="ts">
  import { resolve } from '$app/paths';
  import { startSync } from '#lib/sync';
  import { summarize, exportAll, backupFileName } from '#lib/backup';
  const sync = startSync();
  const st = sync.status;
  const when = (iso: string) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'earlier');
  const mine = $derived($st.kind === 'conflict' ? summarize(exportAll(localStorage).keys) : []);
  const theirs = $derived($st.kind === 'conflict' ? summarize($st.remote.data) : []);
  const line = (rows: { label: string; detail: string }[]) => rows.filter((r) => r.label !== 'Settings and other data').map((r) => `${r.label}: ${r.detail}`).join(' · ') || 'settings only';
  /** Loading the saved copy replaces this device's data, so a copy of it is downloaded first. */
  function keepSaved() {
    const file = exportAll(localStorage);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }));
    a.download = backupFileName().replace('.json', '-this-device.json');
    a.click(); URL.revokeObjectURL(a.href);
    void sync.resolve('saved');
  }
</script>

{#if $st.kind === 'conflict'}
  <div class="sb" role="alert">
    <b>Your progress changed on this device and on another one.</b> Which do you want to keep?
    <div class="opts">
      <div><b>This device</b><small>{line(mine)}</small><button type="button" class="chip" onclick={() => sync.resolve('device')}>Keep this device's</button></div>
      <div><b>Saved copy</b> <small>(saved {when($st.remote.saved)})</small><small>{line(theirs)}</small><button type="button" class="chip" onclick={keepSaved}>Load the saved copy</button></div>
    </div>
    <small>Loading the saved copy downloads a backup of this device's data first, in case you need it.</small>
  </div>
{:else if $st.kind === 'gone'}
  <div class="sb" role="alert">
    Your sync code was deleted (from another device), so this device has stopped syncing. Your data here is untouched.
    <a href={resolve('/backup', {})}>Sync settings</a>
    <button type="button" class="chip" onclick={() => sync.unlink(false)}>OK</button>
  </div>
{/if}

<style>
  .sb { margin: 10px auto 0; max-width: 760px; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--gold); background: var(--deep); font-size: 13px; display: grid; gap: 8px; }
  .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .opts > div { display: grid; gap: 4px; align-content: start; padding: 8px; border: 1px solid var(--line); border-radius: 8px; }
  small { color: var(--mut); }
  @media (max-width: 560px) { .opts { grid-template-columns: 1fr; } }
</style>
