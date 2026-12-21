<script lang="ts">
  import { exportAll, parseBackup, importAll, summarize, hasContent, backupFileName, sizeOf, LAST_BACKUP_KEY, type BackupFile } from '#lib/backup';
  import { startSync, formatCode } from '#lib/sync';

  const sync = startSync();
  const sst = sync.status;
  let linked = $state(sync.state());
  let codeIn = $state('');
  let showCode = $state(false);
  let copied = $state(false);
  // the sync state lives in localStorage; re-read it after every status change (and from other tabs via the status store)
  $effect(() => { $sst; linked = sync.state(); });
  const since = (t: number) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); };
  async function copyCode() { if (!linked) return; try { await navigator.clipboard.writeText(formatCode(linked.code)); copied = true; setTimeout(() => (copied = false), 1500); } catch { showCode = true; } }
  function erase() {
    if (confirm('Delete the saved copy from the server? Every device using this sync code stops syncing. The data in each browser stays where it is.')) void sync.unlink(true);
  }

  const snapshot = () => { const file = exportAll(localStorage); return { file, rows: summarize(file.keys), size: sizeOf(file) }; };
  let cur = $state(snapshot());
  const curHas = $derived(hasContent(cur.rows));
  let last = $state(localStorage.getItem(LAST_BACKUP_KEY) ?? '');
  let incoming = $state<{ file: BackupFile; name: string } | null>(null);
  let safetyCopy = $state(true);
  let msg = $state<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  let busy = $state(false);

  // other tabs (and the dex tracker) can change the data while this page is open
  const refresh = () => { cur = snapshot(); last = localStorage.getItem(LAST_BACKUP_KEY) ?? ''; };

  const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
  const when = (iso: string) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');
  const ago = (iso: string) => {
    const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
  };

  function save(file: BackupFile, stamp: boolean) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }));
    a.download = backupFileName();
    a.click();
    URL.revokeObjectURL(a.href);
    if (stamp) { try { localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString()); } catch { /* not critical */ } last = localStorage.getItem(LAST_BACKUP_KEY) ?? ''; }
  }
  function download() {
    refresh();
    save(cur.file, true);
    msg = { kind: 'ok', text: 'Backup downloaded. Keep it somewhere safe: it holds all your data.' };
  }

  async function onFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement, f = input.files?.[0];
    input.value = '';
    msg = null; incoming = null;
    if (!f) return;
    const r = parseBackup(await f.text());
    if (!r.ok) { msg = { kind: 'bad', text: r.error }; return; }
    if (!Object.keys(r.file.keys).length) { msg = { kind: 'bad', text: 'That backup has no data in it.' }; return; }
    incoming = { file: r.file, name: f.name };
  }

  function restore() {
    if (!incoming) return;
    busy = true;
    refresh();
    if (safetyCopy && atRiskHas) save(cur.file, false);
    const r = importAll(localStorage, incoming.file);
    if (!r.ok) { msg = { kind: 'bad', text: r.error }; busy = false; return; }
    msg = { kind: 'ok', text: `Restored ${r.written} items. Reloading…` };
    incoming = null;
    // the pages read their data when they load, so a reload is what makes the restored data show up everywhere
    setTimeout(() => location.reload(), 900);
  }
  const incomingRows = $derived(incoming ? summarize(incoming.file.keys) : []);
  // only the data this file would actually overwrite is worth warning about
  const atRisk = $derived(incoming ? summarize(Object.fromEntries(Object.entries(cur.file.keys).filter(([k]) => k in incoming!.file.keys))) : []);
  const atRiskHas = $derived(hasContent(atRisk));
</script>

<svelte:head><title>Backup · PokéUtilities</title></svelte:head>
<svelte:window onfocus={refresh} />

<div class="page">
  <h1>Backup</h1>
  <div class="note">Everything you enter here, your collection, dex progress, hunts, notes and settings, lives <b>in this browser</b>. Clearing the site's data, switching browsers or using a new computer would lose it. Turn on sync to keep a saved copy on our server, or download a backup file you keep yourself.</div>

  {#if msg}<div class="stat {msg.kind === 'ok' ? 'ok' : 'bad'}">{msg.text}</div>{/if}

  <section class="card" id="sync">
    <h2 style="margin-top:0">Sync between devices</h2>
    {#if $sst.kind === 'error'}<div class="stat bad">{$sst.text}</div>{/if}
    {#if linked}
      <div class="stat ok">Sync is on. {#if $sst.kind === 'ok'}Last synced {since($sst.at)}.{:else if $sst.kind === 'busy'}Syncing…{:else if $sst.kind === 'conflict'}Waiting for you to choose which data to keep (see the top of the page).{/if}</div>
      <div class="note">Your sync code. Enter it on another phone or computer to get the same data there. <b>Write it down</b>: it is the only way back to your saved copy, and anyone who has it can see and change your data.</div>
      <div class="row code">
        <code>{showCode ? formatCode(linked.code) : formatCode(linked.code).replace(/[A-Z0-9]/g, '•').replace(/^(.{0,4})/, formatCode(linked.code).slice(0, 4))}</code>
        <button class="chip" onclick={() => (showCode = !showCode)}>{showCode ? 'Hide' : 'Show'}</button>
        <button class="chip" onclick={copyCode}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <div class="row">
        <button class="chip" onclick={() => sync.check()}>Sync now</button>
        <button class="chip" onclick={() => sync.unlink(false)}>Stop syncing on this device</button>
        <button class="chip" onclick={erase}>Delete the saved copy</button>
      </div>
    {:else}
      <div class="note">Keeps a copy of all your data on our server, saved automatically as you go. Open the site on another device, enter your sync code, and everything is there. No account or email needed.</div>
      <div class="row"><button class="chip prim" onclick={() => sync.create().then((c) => { if (c) showCode = true; })}>Turn on sync</button></div>
      <div class="note" style="margin-top:12px">Already have a sync code from another device?</div>
      <form class="row" onsubmit={(e) => { e.preventDefault(); void sync.link(codeIn).then(() => { if (sync.state()) codeIn = ''; }); }}>
        <input class="codein" bind:value={codeIn} placeholder="ABCD-EFGH-JKLM-NPQR" autocomplete="off" autocapitalize="characters" spellcheck="false" />
        <button class="chip" disabled={!codeIn.trim()}>Use this code</button>
      </form>
    {/if}
  </section>

  <section class="card">
    <h2 style="margin-top:0">Back up everything</h2>
    {#if !curHas}<div class="note">No collection, hunts or dex progress yet, so there's nothing worth backing up. Use the tools, then come back here.</div>{/if}
    {#if cur.rows.length}
      <table class="rows"><tbody>{#each cur.rows as r}<tr><td>{r.label}</td><td class="r">{r.detail}</td></tr>{/each}</tbody></table>
      <div class="note" style="margin-top:6px">About {kb(cur.size)}. {#if last}Last backup: <b>{when(last)}</b> ({ago(last)}).{:else}<b>No backup yet.</b>{/if}</div>
      <div class="row"><button class="chip prim" onclick={download}>⬇ Download backup</button></div>
    {/if}
  </section>

  <section class="card">
    <h2 style="margin-top:0">Restore from a backup</h2>
    <div class="note">Choose a backup file made here. Everything in the file replaces the matching data in this browser. Data the file doesn't mention is left alone. Close any other tabs of this site first, so they can't write old data back.</div>
    <div class="row"><label class="chip file">Choose backup file…<input type="file" accept=".json,application/json" onchange={onFile} hidden /></label></div>

    {#if incoming}
      <div class="inc">
        <b>{incoming.name}</b>
        <div class="note">Made {incoming.file.exported ? when(incoming.file.exported) : 'at an unknown time'}. It contains:</div>
        <table class="rows"><tbody>{#each incomingRows as r}<tr><td>{r.label}</td><td class="r">{r.detail}</td></tr>{/each}</tbody></table>
        {#if atRiskHas}
          <div class="stat warn">This will replace what this browser has now: {atRisk.filter((r) => r.label !== 'Settings and other data').map((r) => `${r.label.toLowerCase()} (${r.detail})`).join(', ')}.</div>
          <label class="ck"><input type="checkbox" bind:checked={safetyCopy} /> Download a copy of my current data first (recommended)</label>
        {/if}
        <div class="row">
          <button class="chip gold" disabled={busy} onclick={restore}>Restore this backup</button>
          <button class="chip" disabled={busy} onclick={() => (incoming = null)}>Cancel</button>
        </div>
      </div>
    {/if}
  </section>

  <div class="note" style="margin-top:12px">Left out of backups: the dex tracker's temporary restore points, which only exist to undo recent changes. Individual pages also have their own CSV backups (My collection, My dex) if you want a spreadsheet-friendly copy.</div>
</div>

<style>
  .page { padding: 18px; max-width: 1000px; margin: 0 auto; }
  .card { padding: 14px; margin-top: 12px; }
  .rows { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 6px; }
  .rows td { padding: 5px 6px; border-bottom: 1px solid var(--line); }
  .r { text-align: right; color: var(--mut); }
  .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .prim { background: var(--acc); color: #fff; border-color: transparent; font-weight: 700; }
  .gold { background: linear-gradient(135deg, #f59e0b, var(--gold)); color: #1b1400; border-color: transparent; font-weight: 700; }
  .file { display: inline-block; cursor: pointer; }
  .inc { margin-top: 14px; padding: 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--deep); }
  .chip:disabled { opacity: 0.5; cursor: default; }
  .code { align-items: center; }
  .code code { font-size: 16px; letter-spacing: 1px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--deep); }
  .codein { font: inherit; font-family: monospace; font-size: 15px; text-transform: uppercase; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--deep); color: var(--txt); width: min(260px, 100%); }
</style>
