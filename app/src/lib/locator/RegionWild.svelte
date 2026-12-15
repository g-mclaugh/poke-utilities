<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import LocatorLayout from './LocatorLayout.svelte';
  import AreaChips from './AreaChips.svelte';
  import VersionTag from './VersionTag.svelte';
  import { takeQuery } from './games';
  import { VERSION_NAME } from './versions';
  import Sprite from '#lib/components/Sprite.svelte';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import SchematicMap from '#lib/components/SchematicMap.svelte';
  import type { PeekPlace } from '#lib/peek';
  import { loadJSON } from '#lib/data';
  import { persisted } from '#lib/persist';
  import type { SchematicSpec } from '#lib/regional/schematic';
  import { findSpecies, inVersion, levelText, methodIcon, placesOf, rateText, versOf, withSpawns, type Found, type RegionalData, type VerPick } from '#lib/regional/wild';

  /**
   * The Locator view for a game whose map is a region of routes, towns and dungeons, drawn by the site (SchematicMap)
   * from the shared regional format (lib/regional/wild.ts). One instance per game.
   */
  let { game, file, spec, absent = [], title, tag, blurb, start, more, missing = 'It may be a gift, trade, evolution or fixed encounter.', mapNote = '', mapView, mapCredit = 'The map is drawn by this site.', legend = 'Orange roads are routes (light blue lanes are sea routes), red squares are towns, green squares caves and other places.' }: {
    game: string; file: string; spec: SchematicSpec; /** ids of map places that do not exist in this game (the map is shared with a sibling game) */ absent?: string[]; title: string; tag: string; blurb: string;
    /** the place opened first */
    start: string; more?: Snippet;
    /** said after "Not listed as a wild Pokémon" when a search finds nothing */
    missing?: string;
    /** extra sentence under the map */
    mapNote?: string;
    /** what the map's shapes mean */
    legend?: string;
    /** replaces the site-drawn map (e.g. a map from the game's own art) */
    mapView?: Snippet<[{ selected: string; lit: Set<string>; active: Set<string>; names: Record<string, string>; open: (id: string) => void }]>;
    /** credit sentence for that map */
    mapCredit?: string;
  } = $props();

  let data = $state<RegionalData | null>(null);
  let failed = $state(false);
  let query = $state(takeQuery());
  // svelte-ignore state_referenced_locally
  const pickStore = persisted<VerPick>(`sv_locver_${game}`, 'both');
  // svelte-ignore state_referenced_locally
  let selected = $state(start);

  onMount(() => { loadJSON<RegionalData>(file).then((d) => (data = d), () => (failed = true)); });

  const pick = $derived($pickStore);
  const found = $derived(data ? findSpecies(data, query, pick) : []);
  const lit = $derived(placesOf(found));
  const places = $derived(data ? withSpawns(data, pick) : []);
  const active = $derived(new Set(places.map((p) => p.id)));
  const place = $derived(data?.locs.find((l) => l.id === selected) ?? null);
  const foundMons = $derived(new Set(found.map((f) => f.mon)));
  const both = $derived(pick === 'both');
  const open = (id: string) => (selected = id);
  const absentSet = $derived(new Set(absent));
  const hasAbsent = $derived(absent.length > 0);

  function peekPlaces(f: Found): PeekPlace[] {
    const out: (PeekPlace & { n: number })[] = [];
    for (const h of [...f.hits].sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1))) {
      const p = out.find((x) => x.id === h.place.id);
      if (p) { p.n++; continue; }
      const vs = versOf(data!, h.v);
      out.push({ id: h.place.id, name: h.place.name + (h.part && h.part !== 'Main Area' ? ` (${h.part})` : ''), icon: methodIcon(h.method), rate: h.rate, side: h.method, n: 0,
        sub: `${h.method} · Lv ${levelText(h.lo, h.hi)}`, tag: both && vs.length ? { text: `${vs.map((x) => VERSION_NAME[x]).join(' / ')} only`, cls: vs[0] } : undefined });
    }
    return out.map(({ n, ...p }) => ({ ...p, sub: p.sub + (n ? ` · +${n} more here` : '') }));
  }
  const foundFor = (mi: number) => (data ? findSpecies(data, String(data.mons[mi][0]), pick).find((f) => f.mon === mi) : undefined);
</script>

<LocatorLayout bind:query selKey={selected} {title} {tag} loading={!data} {failed} {blurb}>
  {#snippet options()}
    {#if data && data.versions.length > 1}
      <div class="seg">
        <button class:on={pick === 'both'} onclick={() => pickStore.set('both')}>{data.versions.length > 2 ? 'All games' : 'Both games'}</button>
        {#each data.versions as v (v)}<button class:on={pick === v} onclick={() => pickStore.set(v)}>{VERSION_NAME[v]}</button>{/each}
      </div>
    {/if}
  {/snippet}

  {#snippet results()}
    {#if query.trim() && !found.length}<div class="mut">Not listed as a wild Pokémon in {both && data && data.versions.length > 1 ? 'either game' : 'this game'}. {missing}</div>{/if}
    {#each found as f (f.mon)}
      <div class="hit">
        <Sprite file={f.file} size={44} shiny={false} />
        <div>
          <MonPeek mon={{ d: f.d, n: f.name, file: f.file, fl: f.fl, noForms: !!f.fl }} places={() => peekPlaces(f)} note={both ? undefined : 'this game'} onplace={open}><b>{f.name}</b></MonPeek>
          <span class="mut">{f.hits.length} spawn{f.hits.length === 1 ? '' : 's'}</span>
          <ul>
            {#each f.hits as h, i (i)}
              {@const vs = versOf(data!, h.v)}
              <li>
                <button class="lnk" onclick={() => open(h.place.id)}>{h.place.name}</button>{#if h.part && h.part !== 'Main Area'} <span class="mut">({h.part})</span>{/if}
                · {h.method}{#if h.rate !== null} · <b>{rateText(h.rate)}</b>{/if} · Lv {levelText(h.lo, h.hi)}{#if both}{#each vs as v (v)} <VersionTag {v} only={vs.length === 1} />{/each}{/if}
              </li>
            {/each}
          </ul>
        </div>
      </div>
    {/each}
  {/snippet}

  {#snippet map()}
    {#if mapView}
      {@render mapView({ selected, lit, active, names: Object.fromEntries((data?.locs ?? []).map((l) => [l.id, l.name])), open })}
      <div class="mut" style="margin-top:6px">{legend} Gold has your search; grayed ones have no wild Pokémon.{mapNote ? ` ${mapNote}` : ''}</div>
    {:else}
      <SchematicMap {spec} {selected} {lit} {active} absent={absentSet} onpick={open} />
      <div class="mut" style="margin-top:6px">{legend} Gold has your search; faded ones have no wild Pokémon.{hasAbsent ? ' Grey ones are not in this game.' : ''} Drawn by this site in the style of the in-game town map, not to scale.{mapNote ? ` ${mapNote}` : ''}</div>
    {/if}
  {/snippet}

  {#snippet picker()}
    <AreaChips items={places.map((p) => ({ id: p.id, name: p.name }))} {selected} {lit} onselect={open} />
  {/snippet}

  {#snippet detail()}
    {#if place && data}
      <h3>{place.name}</h3>
      {#if !active.has(place.id)}<div class="mut">No wild Pokémon here{both ? '' : ' in this game'}.</div>{/if}
      {#each place.parts as p, pi (pi)}
        {@const groups = p.groups.map((g) => ({ g, rows: g.rows.filter((r) => inVersion(data!, r[4], pick)) })).filter((x) => x.rows.length)}
        {#if groups.length}
          {#if p.name && place.parts.length > 1}<h4>{p.name}</h4>{/if}
          {#each groups as { g, rows } (g.m)}
            <div class="lbl">{methodIcon(data.methods[g.m])} {data.methods[g.m]}</div>
            <table class="mk">
              <tbody>
                {#each rows as r, ri (ri)}
                  {@const [d, n, f, fl] = data.mons[r[0]]}
                  {@const vs = versOf(data, r[4])}
                  <tr class:hl={query.trim() && foundMons.has(r[0])}>
                    <td><MonPeek mon={{ d, n, file: f, fl, noForms: !!fl }} places={() => { const ff = foundFor(r[0]); return ff ? peekPlaces(ff) : []; }} note={both ? undefined : 'this game'} onplace={open}><Sprite file={f} size={32} shiny={false} /></MonPeek></td>
                    <td>{n}{#if both}{#each vs as v (v)} <VersionTag {v} />{/each}{/if}{#if r[5]?.length}<div class="mut call">Called by {r[5].map((c) => data!.mons[c][1]).join(', ')} (SOS)</div>{/if}</td>
                    <td class="r">{rateText(r[1])}</td>
                    <td class="r">Lv {levelText(r[2], r[3])}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {/each}
        {/if}
      {/each}
    {/if}
  {/snippet}

  {#snippet more()}{#if more}{@render more()}{/if}{/snippet}

  {#snippet credits()}
    {#if data}Spawn tables: <a href={data.source.url} target="_blank" rel="noopener">{data.source.name}</a>. They come from that one source and are not yet cross-checked against a second. {mapCredit}{/if}
  {/snippet}
</LocatorLayout>

<style>
  .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); margin-top: 10px; }
  .hit ul { margin: 4px 0 0; }
  .call { font-size: 11px; margin: 0; }
</style>
