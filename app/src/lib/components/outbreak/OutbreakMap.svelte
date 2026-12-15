<script lang="ts">
  import L from 'leaflet';
  import 'leaflet/dist/leaflet.css';
  import { onMount } from 'svelte';
  import { asset } from '#lib/config';
  import { N } from '#lib/outbreak/constants';
  import { computeShade, computeStand, type Index, type Shade, type Stand } from '#lib/outbreak/model';
  import { loadTerrain } from '#lib/outbreak/terrain';
  import { paintMasks } from '#lib/outbreak/paint';
  import { obStand } from '#lib/outbreak/stores';
  import { REGIONS, type AppData, type ListEntry, type OutbreakData, type RegionKey } from '#lib/outbreak/types';
  import Pin from '../Pin.svelte';

  let { app, ob, idx, entry, region, onregion }: { app: AppData; ob: OutbreakData; idx: Index; entry: ListEntry | null; region: RegionKey; onregion: (r: RegionKey) => void } = $props();

  const BOUNDS: L.LatLngBoundsLiteral = [[-512, 0], [0, 512]];
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const px2ll = (x: number, y: number): L.LatLngTuple => [(-y / N) * 512, (x / N) * 512];
  const PIN_SVG = '<svg width="30" height="38" viewBox="0 0 30 38"><path d="M15 36C15 36 3 22 3 14a12 12 0 0124 0c0 8-12 22-12 22z" fill="#5b4bff" stroke="#fff" stroke-width="2.5"/><circle cx="15" cy="12" r="3.6" fill="#fff"/><path d="M9 21a6 6 0 0112 0z" fill="#fff"/></svg>';

  // zoomSnap is fractional, but the tile pyramid only has whole zoom levels: a redraw after setUrl() asked for e.g. z=0.5 and got 404s
  const SnapTiles = (L.TileLayer as any).extend({ _clampZoom(z: number) { return (L.TileLayer.prototype as any)._clampZoom.call(this, Math.round(z)); } });
  let el: HTMLDivElement;
  let map: L.Map, tiles: L.TileLayer, overlay: L.ImageOverlay | null = null, labels: L.LayerGroup, pins: L.LayerGroup;
  let ready = $state(false);
  let shade = $state<Shade | null>(null);
  let terr = $state<Uint8Array | null>(null);
  let stand = $state<Stand | null>(null);
  let token = 0;

  onMount(() => {
    map = L.map(el, { crs: L.CRS.Simple, minZoom: 0, maxZoom: 5, zoomSnap: 0.25 });
    tiles = new SnapTiles(asset(`assets/tiles/${region}/{z}-{x}-{y}.png`), { noWrap: true, maxNativeZoom: 3, errorTileUrl: BLANK, attribution: "Map: <a href='https://www.serebii.net'>Serebii.net</a>" }).addTo(map);
    const b = L.latLngBounds(BOUNDS);
    map.setMaxBounds(b.pad(0.6));
    map.fitBounds(b);
    labels = L.layerGroup().addTo(map);
    pins = L.layerGroup().addTo(map);
    ready = true;
    return () => map.remove();
  });

  // region switch: swap the base tiles
  $effect(() => {
    if (!ready) return;
    tiles.setUrl(asset(`assets/tiles/${region}/{z}-{x}-{y}.png`));
    map.fitBounds(L.latLngBounds(BOUNDS));
  });

  // species/region change: recompute the pink mask
  $effect(() => {
    const e = entry, reg = region;
    if (!ready) return;
    const my = ++token;
    shade = null; terr = null;
    labels.clearLayers();
    if (!e || !e.regs[reg]) return;
    loadTerrain(app, reg).then((t) => {
      if (my !== token) return;
      const sh = computeShade(app, idx, e, reg, t);
      for (const a in sh.hit) {
        const ts = sh.hit[a], d = app.regions[reg].d;
        const cx = ts.reduce((s, q) => s + q.x, 0) / ts.length, cy = ts.reduce((s, q) => s + q.y, 0) / ts.length;
        L.marker([(-cy / d) * 512, (cx / d) * 512], { icon: L.divIcon({ className: '', html: `<div class="alabel">${app.pages[+a].replace(/ Province/, '')}</div>`, iconSize: [0, 0] }), interactive: false }).addTo(labels);
      }
      terr = t; shade = sh;
    });
  });

  // paint pink + (optionally) the stand zone
  $effect(() => {
    const sh = shade, t = terr, on = $obStand;
    if (!ready) return;
    pins.clearLayers();
    if (overlay) { overlay.remove(); overlay = null; }
    if (!sh || !t) { stand = null; return; }
    const st = on ? computeStand(app, sh, t) : null; // local: reading `stand` here would make this effect depend on its own output
    stand = st;
    overlay = L.imageOverlay(paintMasks(sh, st), BOUNDS, { opacity: 1 }).addTo(map);
    if (st) for (const b of st.pins)
      L.marker(px2ll(b.x, b.y), { icon: L.divIcon({ className: '', html: PIN_SVG, iconSize: [30, 38], iconAnchor: [15, 36] }), keyboard: false }).bindTooltip('Stand around here', { direction: 'top', offset: [0, -30] }).addTo(pins);
  });

  const biomeNames = $derived(shade ? shade.codes.map((c) => ob.key[shade!.reg][c]).join(' / ') : '');
</script>

<div class="wrap">
  <div bind:this={el} class="map"></div>
  <div class="tabs seg">
    {#each Object.keys(REGIONS) as r (r)}
      <button class:on={r === region} onclick={() => onregion(r as RegionKey)}>{REGIONS[r as RegionKey]}{entry ? (entry.regs[r as RegionKey] ? ' ✓' : ' –') : ''}</button>
    {/each}
  </div>
  <div class="banner">
    {#if !entry}
      Pick a Pokémon on the left to see where its outbreak can appear.
    {:else if !entry.regs[region]}
      <b>{entry.label}</b> doesn't have mass outbreaks in {REGIONS[region]}. Try another region tab (✓).
    {:else if shade && !shade.tiles}
      <b>No overworld tiles for this biome.</b> It's inside caves/interiors the overworld map doesn't cover — see the area list on the right.
    {:else if shade}
      <span class="sq"></span>
      {#if shade.mode === 'natural'}Where {entry.label} naturally spawns, limited to its outbreak biome ({biomeNames}) — about 5%-of-map blocks, so edges are approximate and not every block is equally common.
      {:else}No natural-spawn data for {entry.label} here, so this shows every area containing {biomeNames}.{/if}
      {#if $obStand}
        <Pin w={16} h={20} /> Stand-near zone.
        {#if !stand || !stand.px} No walkable ground found to stand on here.
        {:else if stand.ring} The area is too small to stand away from the biome, so the pin marks nearby ground just outside it.
        {:else} Pins mark good spots in the same area, {stand.used}+ map-px from the biome.{/if}
      {/if}
    {:else}
      Loading map…
    {/if}
  </div>
</div>

<style>
  .wrap { position: relative; height: 100%; min-height: 420px; }
  .map { height: 100%; background: var(--deep); }
  :global(.leaflet-container) { background: var(--deep); }
  .tabs { position: absolute; z-index: 1000; top: 10px; left: 56px; }
  .banner { position: absolute; z-index: 1000; left: 50%; bottom: 18px; transform: translateX(-50%); max-width: 75%; background: #10151f; border: 1px solid #3a4666; color: #fff; padding: 10px 14px; border-radius: 10px; font-size: 13px; }
  .sq { display: inline-block; width: 12px; height: 12px; background: #ec4899; border: 2px solid #be185d; vertical-align: -2px; }
  :global(.alabel) { color: #fff; font-size: 11px; font-weight: 700; text-shadow: 0 0 3px #000, 0 0 3px #000, 0 0 6px #000; white-space: nowrap; pointer-events: none; }
</style>
