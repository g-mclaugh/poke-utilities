<script lang="ts">
  import Dialog from '#lib/components/Dialog.svelte';
  import { toast } from '#lib/toast';
  import { buildProgressCsv, countCodes, readProgressCsv, type Codes } from './progress';
  import type { Dex } from './dex.svelte';
  /** Backup and restore points for dex progress saved the old way (one code per slot). New progress lives in My collection and its own backup. */
  let { dex, onclose }: { dex: Dex; onclose: () => void } = $props();
  let preview = $state<{ codes: Codes; known: number; unknown: number } | null>(null);
  let error = $state('');
  let askReset = $state(false);
  const cur = $derived(countCodes(dex.progress.codes));
  const m = $derived(dex.progress.meta);
  const fmt = (n: number) => n.toLocaleString('en-US');
  const when = (t: number) => { const d = new Date(t); return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  const ago = (t: number) => { if (!t) return 'never'; const d = Math.floor((Date.now() - t) / 86400000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buildProgressCsv(dex.model!, dex.progress.codes)], { type: 'text/csv;charset=utf-8' }));
    a.download = `shiny-living-dex-backup-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    dex.markBackedUp(); toast('Backup downloaded. Keep the file somewhere safe.');
  }
  async function onFile(ev: Event) {
    const input = ev.currentTarget as HTMLInputElement, f = input.files?.[0];
    if (!f || !dex.model) return;
    const r = readProgressCsv(await f.text(), dex.model);
    input.value = '';
    if ('error' in r) { error = r.error; preview = null; } else { error = ''; preview = r; }
  }
  function apply(merge: boolean) {
    if (!preview) return;
    dex.applyCodes(merge ? { ...dex.progress.codes, ...preview.codes } : { ...preview.codes }, 'Before restoring a backup file');
    preview = null; toast(merge ? 'Merged your backup in.' : 'Backup restored.');
  }
</script>

<Dialog title="Old progress backup" {onclose} width={540}>
  {#if preview}
    {@const pc = countCodes(preview.codes)}
    <h2>Restore this backup?</h2>
    <p>The file has <b>{fmt(pc.have)}</b> complete in Home and <b>{fmt(pc.pend)}</b> caught but not in Home yet.{preview.unknown ? ` ${preview.unknown} rows did not match any Pokémon here and were ignored.` : ''}</p>
    <p>Right now you have {fmt(cur.have)} complete and {fmt(cur.pend)} caught elsewhere. A restore point of your current progress is saved first, so you can undo this.</p>
    <div class="st"><button class="chip prim" type="button" onclick={() => apply(false)}>Replace my progress</button><button class="chip" type="button" onclick={() => apply(true)}>Merge (keep mine, add the file's)</button><button class="chip" type="button" onclick={() => (preview = null)}>Cancel</button></div>
  {:else}
    <h2>Old progress backup</h2>
    <p>Dex progress you marked before My collection existed is saved in this browser as one code per slot. Moving it into the collection (button at the top of My dex) is the best long-term home; until then you can back it up here. The whole site, including your collection, can also be backed up from the <b>Backup</b> page.</p>
    <p>{m.lastBackup ? `Last backup: ${ago(m.lastBackup)}${m.changes ? ` · ${m.changes} change${m.changes > 1 ? 's' : ''} since` : ' · nothing new since'}` : 'You have not downloaded a backup yet.'}</p>
    <div class="st"><button class="chip prim" type="button" onclick={download}>Download backup (CSV)</button><label class="chip pick">Restore from a file…<input type="file" accept=".csv,text/csv" onchange={onFile} hidden /></label></div>
    {#if error}<p class="bad">{error}</p>{/if}
    <h3>Restore points</h3>
    {#if !dex.progress.snaps.length}<p>None yet. One is saved automatically before any change to this progress.</p>{/if}
    {#each dex.progress.snaps as s (s.t)}
      {@const c = countCodes(s.codes)}
      <div class="rp"><div>{when(s.t)}<small>{s.why} · {fmt(c.have)} complete, {fmt(c.pend)} elsewhere</small></div><button class="chip" type="button" onclick={() => { dex.applyCodes({ ...s.codes }, 'Before restoring a restore point'); toast('Restored.'); }}>Restore</button></div>
    {/each}
    <h3>Start over</h3>
    <div class="st">{#if askReset}<button class="chip bad" type="button" onclick={() => { dex.applyCodes({}, 'Before clearing everything'); askReset = false; toast('Cleared. You can bring it back from a restore point.'); }}>Yes, clear all progress</button><button class="chip" type="button" onclick={() => (askReset = false)}>Cancel</button>{:else}<button class="chip bad" type="button" onclick={() => (askReset = true)}>Clear all progress</button>{/if}</div>
    <div class="st" style="margin-top:14px"><button class="chip" type="button" onclick={onclose}>Close</button></div>
  {/if}
</Dialog>

<style>
  h2 { margin: 0 0 6px; font-size: 18px; text-transform: none; letter-spacing: 0; color: var(--txt); }
  h3 { margin: 16px 0 6px; font-size: 14px; text-transform: none; letter-spacing: 0; color: var(--txt); }
  p { margin: 0 0 8px; color: var(--mut); font-size: 14px; }
  small { display: block; color: var(--mut); font-size: 12px; }
  .st { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 8px 0; }
  .rp { display: flex; justify-content: space-between; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px solid var(--line); font-size: 14px; }
  .prim { background: var(--line2); border-color: var(--acc); }
  .bad { color: var(--bad); }
  .pick { cursor: pointer; }
</style>
