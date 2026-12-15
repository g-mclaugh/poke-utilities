<script lang="ts">
  import L from 'leaflet';
  import 'leaflet/dist/leaflet.css';
  import { onMount } from 'svelte';
  import { asset } from '#lib/config';
  import { N } from '#lib/outbreak/constants';
  import { REGIONS, type RegionKey } from '#lib/outbreak/types';
  import { paintZones } from '#lib/isolation/zones';
  import type { IsoController } from '#lib/isolation/controller.svelte';
  import { cap } from '#lib/types';

  let { ctl, showAreas }: { ctl: IsoController; showAreas: boolean } = $props();

  const BOUNDS: L.LatLngBoundsLiteral = [[-512, 0], [0, 512]];
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const px2ll = (x: number, y: number): L.LatLngTuple => [(-y / N) * 512, (x / N) * 512];

  // zoomSnap is fractional, but the tile pyramid only has whole zoom levels: a redraw after setUrl() asked for e.g. z=0.5 and got 404s
  const SnapTiles = (L.TileLayer as any).extend({ _clampZoom(z: number) { return (L.TileLayer.prototype as any)._clampZoom.call(this, Math.round(z)); } });
  let el: HTMLDivElement;
  let map: L.Map, tiles: L.TileLayer, overlay: L.ImageOverlay | null = null, labels: L.LayerGroup, zl: L.LayerGroup;
  let ready = $state(false);
  let markers = new Map<number, L.Marker>();

  onMount(() => {
    map = L.map(el, { crs: L.CRS.Simple, minZoom: 0, maxZoom: 5, zoomSnap: 0.25 });
    tiles = new SnapTiles(asset(`assets/tiles/${ctl.region}/{z}-{x}-{y}.png`), { noWrap: true, maxNativeZoom: 3, errorTileUrl: BLANK, attribution: "Map: <a href='https://www.serebii.net'>Serebii.net</a>" }).addTo(map);
    const b = L.latLngBounds(BOUNDS);
    map.setMaxBounds(b.pad(0.6));
    map.fitBounds(b);
    labels = L.layerGroup().addTo(map);
    zl = L.layerGroup().addTo(map);
    map.on('click', () => ctl.select(null));
    ready = true;
    return () => map.remove();
  });

  // region switch: swap the base tiles and re-fit
  let lastReg: RegionKey | null = null;
  $effect(() => {
    const r = ctl.region;
    if (!ready) return;
    tiles.setUrl(asset(`assets/tiles/${r}/{z}-{x}-{y}.png`));
    if (lastReg && lastReg !== r) map.fitBounds(L.latLngBounds(BOUNDS));
    lastReg = r;
  });

  // area names, from the tiles that are confidently matched to an area
  $effect(() => {
    const r = ctl.region, on = showAreas;
    if (!ready) return;
    labels.clearLayers();
    if (!on) return;
    const reg = ctl.app.regions[r], by: Record<number, { x: number; y: number }[]> = {};
    for (const t of reg.tiles) if (t.ac) (by[t.a] ??= []).push(t);
    for (const a in by) {
      const ts = by[a], cx = ts.reduce((s, t) => s + t.x, 0) / ts.length, cy = ts.reduce((s, t) => s + t.y, 0) / ts.length;
      L.marker([(-cy / reg.d) * 512, (cx / reg.d) * 512], { icon: L.divIcon({ className: '', html: `<div class="alabel">${ctl.app.pages[+a].replace(/ Province/, '')}</div>`, iconSize: [0, 0] }), interactive: false }).addTo(labels);
    }
  });

  // shaded zones + numbered markers
  $effect(() => {
    const out = ctl.out, r = ctl.region, margin = ctl.margin;
    if (!ready) return;
    zl.clearLayers(); markers.clear();
    if (overlay) { overlay.remove(); overlay = null; }
    if (!out) return;
    const set = out.sets[r];
    if (set.zones.length) overlay = L.imageOverlay(paintZones(set, margin), BOUNDS, { opacity: 1 }).addTo(map);
    for (const z of set.zones) {
      const m = L.marker(px2ll(z.anchor[0], z.anchor[1]), { icon: L.divIcon({ className: '', html: `<div class="znum ${z.tier === 'near' ? 'near' : ''}">${z.n}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(zl);
      m.on('click', (e) => { L.DomEvent.stopPropagation(e); ctl.select(z.n, true); });
      markers.set(z.n, m);
    }
  });

  // highlight the selected marker
  $effect(() => {
    const n = ctl.selN;
    void ctl.out; void ctl.region;
    for (const [k, m] of markers) m.getElement()?.firstElementChild?.classList.toggle('sel', k === n);
  });

  // center on the selected zone at a zoom that fits it (setView, not flyTo, so maxBounds can't yank the view back)
  let lastFly = 0;
  $effect(() => {
    const f = ctl.fly;
    if (!ready || f === lastFly) return;
    lastFly = f;
    const z = ctl.sel;
    if (!z) return;
    const bd = L.latLngBounds(px2ll(z.comp.x0, z.comp.y1), px2ll(z.comp.x1, z.comp.y0)).pad(0.3);
    map.setView(bd.getCenter(), Math.max(map.getMinZoom(), Math.min(map.getBoundsZoom(bd, false), 3.25)), { animate: true, duration: 0.5 });
  });

  const banner = $derived.by(() => {
    const b = ctl.out?.banner;
    if (!b || !ctl.target) return null;
    return { b, who: cap(ctl.app.species[ctl.target.keys[0]].name), type: cap(ctl.type) };
  });
</script>

<div class="wrap">
  <div bind:this={el} class="map"></div>
  <div class="tabs seg">
    {#each Object.entries(REGIONS) as [r, label] (r)}
      <button class:on={r === ctl.region} onclick={() => ctl.setRegion(r as RegionKey)}>{label}{ctl.out?.counts[r as RegionKey] ? ` · ${ctl.out.counts[r as RegionKey]}` : ''}</button>
    {/each}
  </div>
  {#if banner}
    <div class="banner">
      {#if banner.b.kind === 'near'}<b>No fully isolated spot</b> for {banner.who} as a {banner.type}-type in this version/time. Showing the <b>closest spots</b> (it shares with up to {banner.b.maxComp} other {banner.type} Pokémon). Use the slider to show more or fewer.
      {:else if banner.b.kind === 'none'}<b>No usable spot</b> for {banner.who} as a {banner.type}-type in this version/time. Try the other type, the other game version, or a different time of day.
      {:else}<b>No spots at this setting.</b> Slide right, or press “Set to the minimum that shows spots”.{/if}
    </div>
  {/if}
</div>

<style>
  .wrap { position: relative; height: 100%; min-height: 420px; }
  .map { height: 100%; background: var(--deep); }
  :global(.leaflet-container) { background: var(--deep); }
  .tabs { position: absolute; z-index: 1000; top: 10px; left: 56px; }
  .banner { position: absolute; z-index: 1000; left: 50%; bottom: 18px; transform: translateX(-50%); max-width: 70%; background: var(--gold-bg); border: 1px solid var(--gold-line); color: #fff; padding: 10px 14px; border-radius: 10px; font-size: 13px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5); }
  :global(.alabel) { color: #fff; font-size: 11px; font-weight: 700; text-shadow: 0 0 3px #000, 0 0 3px #000, 0 0 6px #000; white-space: nowrap; pointer-events: none; opacity: 0.85; }
</style>
