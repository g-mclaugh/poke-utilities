<script lang="ts">
  import { takeQuery } from './games';
  import AreaChips from './AreaChips.svelte';
  import LocatorLayout from './LocatorLayout.svelte';
  import { onMount } from 'svelte';
  import Sprite from '#lib/components/Sprite.svelte';
  import LocatorMap from '#lib/components/LocatorMap.svelte';
  import { HISUI_MAP } from '#lib/arceus/map';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import { arceusPlaces } from '#lib/peek';
  import Toggle from '#lib/components/Toggle.svelte';
  import { loadJSON } from '#lib/data';
  import { charm } from '#lib/stores';
  import { fmtN, fmtPct } from '#lib/odds';
  import {
    plaOdds, plaRolls, charmApplies, shinyInOutbreak, whereIs, label, SPAWNS, DISTORTION_CHANCE,
    type PlaData, type Research, type Outbreak, type OutbreakKind
  } from '#lib/arceus/logic';

  let data = $state<PlaData | null>(null);
  let failed = $state(false);
  let area = $state('Obsidian Fieldlands');
  let kind = $state<OutbreakKind>('mo');
  let research = $state<Research>('none');
  let query = $state(takeQuery());

  onMount(() => { loadJSON<PlaData>('data/pla_outbreaks.json').then((d) => (data = d), () => (failed = true)); });

  const mons = $derived(data ? data[kind][area] : []);
  const input = $derived({ research, charm: $charm, outbreak: kind as Outbreak });
  const base = $derived(plaOdds({ research, charm: $charm, outbreak: 'none' }));
  const odds = $derived(plaOdds(input));
  const found = $derived(data ? whereIs(data, query) : []);
  const placesFor = (m: { d: number; fl?: string }) => arceusPlaces(data ? (whereIs(data, String(m.d)).find((h) => h.mon.d === m.d && (h.mon.fl ?? '') === (m.fl ?? ''))?.where ?? []) : []);
  // areas where the searched species can appear, for the kind of outbreak selected
  const lit = $derived([...new Set(found.flatMap((h) => h.where.filter((w) => w.kind === kind).map((w) => w.area)))]);
  const range = (r: [number, number] | null | undefined) => (r ? (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`) : '—');
  const spawns = $derived(SPAWNS[kind]);
  const kindName = (k: OutbreakKind) => (k === 'mo' ? 'Mass outbreak' : 'Massive mass outbreak');
  const RES: [Research, string][] = [['none', 'No research'], ['l10', 'Level 10'], ['perfect', 'Perfect']];
</script>

<LocatorLayout bind:query placeholder="Species name or dex number" selKey={area} title="Legends: Arceus outbreaks" tag="outbreaks and space-time distortions" loading={!data} {failed}
  blurb="Which Pokémon can show up in each area's mass outbreaks and massive mass outbreaks, with the shiny odds for each. Species lists and levels come from community research, credited at the bottom.">
  {#snippet results()}
    {#if query.trim() && !found.length}<div class="mut">No outbreak lists that species. It may only appear as a regular spawn or in a distortion.</div>{/if}
    {#each found as h (h.mon.d + (h.mon.fl ?? ''))}
      <div class="hit">
        <Sprite file={h.mon.file} size={44} shiny={false} />
        <div>
          <MonPeek mon={h.mon} places={() => arceusPlaces(h.where)} onplace={(a) => (area = a)}><b>{label(h.mon)}</b></MonPeek>
          <div class="mut">
            {#each h.where as w, i (w.area + w.kind)}{i ? ' · ' : ''}{w.area} ({w.kind === 'mo' ? 'mass' : 'massive mass'}){/each}
          </div>
        </div>
      </div>
    {/each}
  {/snippet}

  {#snippet map()}
    <LocatorMap map={HISUI_MAP} region={area} litRegions={lit} onregion={(a) => (area = a)} onloc={(a) => (area = a)} />
    <div class="mut" style="margin-top:6px">{query.trim() && found.length ? `Highlighted: where your search appears in ${kind === 'mo' ? 'mass' : 'massive mass'} outbreaks. ` : ''}Area outlines are approximate. Map image: Game Freak / The Pokémon Company, via Serebii.net.</div>
  {/snippet}

  {#snippet picker()}
    <div class="seg">
      <button class:on={kind === 'mo'} onclick={() => (kind = 'mo')}>Mass outbreak</button>
      <button class:on={kind === 'mmo'} onclick={() => (kind = 'mmo')}>Massive mass outbreak</button>
    </div>
    <h3 style="margin-top:12px">Area</h3>
    <AreaChips items={data!.areas.map((a) => ({ id: a, name: a }))} selected={area} onselect={(a) => (area = a)} />
  {/snippet}

  {#snippet detail()}
    <h3>{kindName(kind)} in {area} <span class="tag">{mons.length} species</span></h3>
    {#if kind === 'mo'}
      <table class="mk">
        <thead><tr><th></th><th>Pokémon</th><th class="r">Level</th><th class="r">Alpha</th></tr></thead>
        <tbody>
          {#each mons as m (m.d + (m.fl ?? ''))}
            <tr><td><MonPeek mon={m} places={() => placesFor(m)} onplace={(a) => (area = a)}><Sprite file={m.file} size={36} shiny={false} /></MonPeek></td><td>{label(m)}</td><td class="r">{range(m.lv)}</td><td class="r">{range(m.alpha)}</td></tr>
          {/each}
        </tbody>
      </table>
      <div class="mut" style="margin-top:6px">Levels for Crimson Mirelands Psyduck are blank because the source lists them backwards.</div>
    {:else}
      <div class="mons">
        {#each mons as m (m.d + (m.fl ?? ''))}
          <div class="mon"><MonPeek mon={m} places={() => placesFor(m)} onplace={(a) => (area = a)}><Sprite file={m.file} size={44} shiny={false} /> {label(m)}</MonPeek></div>
        {/each}
      </div>
    {/if}
  {/snippet}

  {#snippet more()}
    <section class="card">
      <h3>Shiny odds</h3>
      <div class="lbl">Species research</div>
      <div class="seg">
        {#each RES as [v, t] (v)}<button class:on={research === v} onclick={() => (research = v)}>{t}</button>{/each}
      </div>
      <Toggle on={$charm} label="Shiny Charm" sub={$charm && !charmApplies(input) ? 'No effect until the species is at research Level 10' : 'Needs research Level 10 or better'} onclick={() => charm.update((c) => !c)} />
      <div class="big">1 in {fmtN(Math.round(10 / odds.p) / 10)}</div>
      <div class="mut">{plaRolls(input)} rolls · {fmtPct(odds.p)} per Pokémon, versus 1 in {fmtN(Math.round(1 / base.p))} outside an outbreak with the same boosts.</div>
      <div class="mut" style="margin-top:6px">One {kindName(kind).toLowerCase()} spawns about {spawns[0]}–{spawns[1]} Pokémon on the first wave, so each one gives roughly {fmtPct(shinyInOutbreak(odds.p, spawns[0]))} to {fmtPct(shinyInOutbreak(odds.p, spawns[1]))} for a shiny.</div>
    </section>

    <section class="card">
      <h3>How outbreaks refresh</h3>
      <ul>
        <li>Outbreaks do refresh. Going back to Jubilife Village gives each area a chance (about 20% per area in the sources we checked) to start a new one, so leaving and returning is a way to reroll.</li>
        <li>The sources disagree on the exact chance and trigger (some say 25%, others tie it to storm weather), so treat the figure as approximate.</li>
        <li>A mass outbreak spawns 10–15 Pokémon, four at a time. A massive mass outbreak is made of waves: the first has 8–10 Pokémon, and a second, smaller wave sometimes follows. Sources differ on its exact size (6–8 or 6–7).</li>
        <li>A massive mass outbreak gives fewer shiny rolls than a regular one (+12 against +25), but it can contain rarer species and more of them.</li>
      </ul>
    </section>

    <section class="card">
      <h3>Space-time distortions</h3>
      <div class="note">Distortions are random events that bring items and a few Pokémon that don't appear elsewhere. The chance grows the longer you stay in an area without one, and unlocks after the main story reaches its first distortion.</div>
      <table class="mk" style="max-width:420px;margin-top:8px">
        <thead><tr><th>Minutes in area</th><th class="r">Added</th><th class="r">Total chance</th></tr></thead>
        <tbody>{#each DISTORTION_CHANCE as r (r.minutes)}<tr><td>{r.minutes}</td><td class="r">+{r.add}%</td><td class="r">{r.total}%</td></tr>{/each}</tbody>
      </table>
      <h4>Pokémon only found in distortions</h4>
      <div class="dist">
        {#each data!.areas as a (a)}
          <div><b>{a}</b><div class="mut">{(data!.distortion_only[a] ?? []).join(', ')}</div></div>
        {/each}
      </div>
    </section>
  {/snippet}

  {#snippet credits()}
    Map image (Game Freak / The Pokémon Company) and outbreak species lists and shiny rates: <a href="https://www.serebii.net/legendsarceus/" target="_blank" rel="noopener">Serebii.net</a>.
    Outbreak mechanics: <a href="https://bulbapedia.bulbagarden.net/wiki/Mass_outbreak" target="_blank" rel="noopener">Bulbapedia</a>.
    Level ranges: the altissimo1 Supplementary Series. Thanks to all three and to the community members who tested these mechanics. Shiny odds on this page are calculated by PokéUtilities and checked against the published figures.
  {/snippet}
</LocatorLayout>

<style>
  .card ul { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-size: 13px; }
  .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); margin-top: 8px; }
  .big { font-size: 34px; font-weight: 800; color: var(--gold); line-height: 1.1; margin-top: 10px; }
  .mon { display: flex; align-items: center; gap: 6px; font-size: 12px; }
  .dist { display: grid; gap: 8px; }
</style>
