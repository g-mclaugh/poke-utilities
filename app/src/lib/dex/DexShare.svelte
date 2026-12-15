<script lang="ts">
  import { onMount } from 'svelte';
  import Dialog from '#lib/components/Dialog.svelte';
  import { trainerName } from '#lib/collection/store';
  import { persisted } from '#lib/persist';
  import { toast } from '#lib/toast';
  import { renderShare, shareInfo, shareFileName, toBlob } from './shareImage';
  import type { Dex } from './dex.svelte';
  /** Makes a picture of the open dex that can be copied, saved, or sent on through the phone's share sheet. */
  let { dex, onclose }: { dex: Dex; onclose: () => void } = $props();
  const info = $derived(shareInfo(dex, $trainerName));
  const style = persisted<'simple' | 'advanced'>('sv_share_style', 'simple', (r) => (JSON.parse(r) === 'advanced' ? 'advanced' : 'simple'));
  let blob = $state.raw<Promise<Blob> | null>(null);
  let url = $state('');
  let error = $state('');
  const canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
  const name = $derived(shareFileName(info.title, info.subtitle));
  let mounted = false, seq = 0;
  /** draw (again) whenever the name changes, a moment after typing stops */
  function draw() {
    const my = ++seq, p = renderShare(dex, $trainerName, $style).then(toBlob);
    blob = p; error = '';
    p.then((b) => { if (my !== seq) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); }).catch((e) => (error = String(e?.message ?? e)));
  }
  let timer: ReturnType<typeof setTimeout>;
  $effect(() => { void [$trainerName, $style]; clearTimeout(timer); timer = setTimeout(draw, mounted ? 400 : 0); mounted = true; return () => clearTimeout(timer); });
  onMount(() => () => { seq++; if (url) URL.revokeObjectURL(url); });
  const canShare = $derived(typeof navigator.canShare === 'function' && typeof navigator.share === 'function');
  async function copy() {
    if (!blob) return;
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('Picture copied. Paste it into a chat or post.'); }
    catch { toast('Your browser would not copy the picture. Use Download instead.'); }
  }
  function download() {
    if (!url) return;
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  async function share() {
    if (!blob) return;
    try {
      const f = new File([await blob], name, { type: 'image/png' });
      if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: info.title });
      else toast('Sharing pictures is not supported here. Use Download.');
    } catch (e) { if ((e as Error)?.name !== 'AbortError') toast('Could not open the share sheet. Use Download.'); }
  }
</script>

<Dialog title="Share this dex" {onclose} width={760}>
  <h2>Share this dex</h2>
  <p class="note">A picture of <b>{info.title}</b> ({info.subtitle}). Simple is a quick progress card; Advanced shows every Pokémon. Pick a region or game in the tiles first to share only that part.</p>
  <div class="seg" role="group" aria-label="Picture style">
    <button type="button" class:on={$style === 'simple'} onclick={() => ($style = 'simple')}>Simple</button>
    <button type="button" class:on={$style === 'advanced'} onclick={() => ($style = 'advanced')}>Advanced</button>
  </div>
  <label class="nm">Your name on the picture (optional)
    <input type="text" maxlength="40" placeholder="Trainer name" autocomplete="nickname" bind:value={$trainerName} />
  </label>
  <div class="prev">
    {#if error}<p class="err">{error}</p>
    {:else if url}<img src={url} alt="Overview of {info.title}" />
    {:else}<p class="note">Drawing the picture…</p>{/if}
  </div>
  <div class="acts">
    {#if canShare}<button type="button" class="chip prim" disabled={!url} onclick={share}>Share…</button>{/if}
    {#if canCopy}<button type="button" class="chip" class:prim={!canShare} disabled={!url} onclick={copy}>Copy image</button>{/if}
    <button type="button" class="chip" disabled={!url} onclick={download}>Download PNG</button>
    <button type="button" class="chip" onclick={onclose}>Close</button>
  </div>
</Dialog>

<style>
  h2 { margin: 0 0 6px; font-size: 18px; }
  .prev { margin: 10px 0; background: var(--panel2); border: 1px solid var(--line); border-radius: 10px; padding: 6px; min-height: 120px; display: grid; place-items: center; }
  .prev img { display: block; max-width: 100%; max-height: 60vh; object-fit: contain; border-radius: 6px; }
  .acts { display: flex; gap: 8px; flex-wrap: wrap; }
  .nm { display: grid; gap: 4px; font-size: 12px; color: var(--mut); margin-top: 8px; }
  .nm input { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; font-size: 16px; }
  .prim { background: var(--line2); border-color: var(--acc); font-weight: 700; }
  .err { color: #ff8a8a; }
  button:disabled { opacity: 0.5; cursor: default; }
</style>
