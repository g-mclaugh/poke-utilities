<script lang="ts">
  import { GAMES, REGIONS, VIEWS, isRegionalForm } from './model';
  import type { Dex } from './dex.svelte';
  let { dex }: { dex: Dex } = $props();
  const fmt = (n: number) => n.toLocaleString('en-US');
  const c = $derived(dex.counts(dex.list));
  const pct = $derived(c.total ? Math.round((c.caught / c.total) * 1000) / 10 : 0);
  const home = $derived(dex.scope === 'home');
  const byGame = $derived(dex.rtab === 'game' && home);
  const label = $derived(VIEWS.find((v) => v.id === dex.view)!.label.replace(dex.kind === 'reg' ? /^Shiny / : /^$/, ''));
  const tiles = $derived.by(() => {
    if (byGame) return GAMES.map((g) => ({ id: g.id, name: g.short, sub: `${fmt(dex.counts(dex.list.filter((e) => dex.availIn(e, g.id))).miss)} to go`, title: g.label, c: dex.counts(dex.list.filter((e) => dex.availIn(e, g.id))), forms: null as null | ReturnType<typeof dex.counts> }));
    const by = new Map<string, typeof dex.list>();
    for (const r of REGIONS) by.set(r.id, []);
    for (const e of dex.list) { if (home && dex.f.game && !dex.availIn(e, dex.f.game)) continue; if (e.region) by.get(e.region)!.push(e); }
    // the Pokémon of each generation are counted on their own; regional forms (Alolan Vulpix is #37) get a second count
    return REGIONS.filter((r) => by.get(r.id)!.length).map((r) => {
      const all = by.get(r.id)!, forms = all.filter(isRegionalForm);
      return { id: r.id, name: `Gen ${r.gen}`, sub: r.name, title: r.name, c: dex.counts(forms.length ? all.filter((e) => !isRegionalForm(e)) : all), forms: forms.length ? dex.counts(forms) : null };
    });
  });
  const bar = (k: { have: number; game: number; evo: number; total: number }) => { const t = k.total || 1; return [[k.have / t, 'var(--gold)'], [k.game / t, 'var(--teal)'], [k.evo / t, 'var(--evo)']] as const; };
  function pick(id: string) { if (byGame) dex.f.game = dex.f.game === id ? '' : id; else dex.f.region = dex.f.region === id ? '' : id; }
  const sel = (id: string) => (byGame ? dex.f.game === id : dex.f.region === id);
</script>

<section class="sum" aria-live="polite">
  <div><div class="big">{fmt(c.caught)}<small>of {fmt(c.total)}</small></div><div class="pct">{pct}% collected in {label}</div></div>
  <div>
    <div class="bar">{#each bar(c) as [w, col]}<i style="width:{w * 100}%;background:{col}"></i>{/each}</div>
    <div class="counts">
      <span><i class="dot" style="background:var(--gold)"></i><b>{fmt(c.have)}</b> {home ? 'complete in Home' : 'in your collection'}</span>
      <span><i class="dot" style="background:var(--teal)"></i><b>{fmt(c.game)}</b> {home ? 'kept in a game' : 'caught'}</span>
      {#if c.evo || dex.hasEvo}<span><i class="dot" style="background:var(--evo)"></i><b>{fmt(c.evo)}</b> need evolving</span>{/if}
      <span><i class="dot miss"></i><b>{fmt(c.miss)}</b> missing</span>
    </div>
  </div>
</section>

<section class="reg">
  <div class="rh">
    <div class="seg" role="group" aria-label="Completion by">
      <button type="button" class:on={!byGame} onclick={() => (dex.rtab = 'region')}>By region</button>
      {#if home}<button type="button" class:on={byGame} onclick={() => (dex.rtab = 'game')}>By game</button>{/if}
    </div>
    <span>{byGame ? "Share of each game's Pokédex you have. Tap one to show only those Pokémon" : 'Tap one to show only its Pokémon'}</span>
  </div>
  <div class="rg">
    {#each tiles as t (t.id)}
      {@const pc = t.c.total ? Math.round((t.c.caught / t.c.total) * 100) : 0}
      <button type="button" class="rt" aria-pressed={sel(t.id)} onclick={() => pick(t.id)} title="{t.title}: {t.c.have} complete, {t.c.game + t.c.evo} caught elsewhere, {t.c.miss} missing">
        <div class="rn">{t.name}<small>{t.sub}</small></div>
        <div class="rp">{pc}<small>%</small></div>
        <div class="m">{#each bar(t.c) as [w, col]}<i style="width:{w * 100}%;background:{col}"></i>{/each}</div>
        <div class="rc">{fmt(t.c.caught)} / {fmt(t.c.total)}</div>
        {#if t.forms}<div class="rc rf">+ {fmt(t.forms.caught)} / {fmt(t.forms.total)} regional forms</div>{/if}
      </button>
    {/each}
  </div>
</section>

<style>
  .rf { opacity: 0.8; font-size: 11px; }
  .sum { display: grid; grid-template-columns: auto 1fr; gap: 6px 24px; align-items: center; margin: 12px 0; padding: 22px 26px; background: var(--panel); border: 0; border-radius: 24px; }
  .big { color: var(--pink); font-size: clamp(40px, 7vw, 64px); font-weight: 800; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .big small { font-size: 0.38em; color: var(--mut); font-weight: 500; letter-spacing: 0; margin-left: 6px; }
  .pct { color: var(--mut); font-size: 14px; margin-top: 4px; }
  .bar { height: 16px; border-radius: 99px; background: rgba(255,255,255,.08); border: 0; overflow: hidden; display: flex; }
  .bar i, .m i { display: block; height: 100%; }
  .counts { display: flex; gap: 6px 18px; flex-wrap: wrap; margin-top: 10px; font-size: 13px; color: var(--mut); font-variant-numeric: tabular-nums; }
  .counts b { color: var(--txt); font-weight: 600; }
  .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; }
  .dot.miss { background: var(--line); box-shadow: inset 0 0 0 1px var(--mut); }
  .reg { margin: 0 0 12px; }
  .rh { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 2px 8px; font-size: 12px; color: var(--mut); }
  .rg { display: grid; grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); gap: 10px; }
  .rg > :nth-child(9n+1) { --g: #ff5fa2; } .rg > :nth-child(9n+2) { --g: #ff9a3c; } .rg > :nth-child(9n+3) { --g: #2dd4bf; } .rg > :nth-child(9n+4) { --g: #38bdf8; } .rg > :nth-child(9n+5) { --g: #8b7bff; } .rg > :nth-child(9n+6) { --g: #f472b6; } .rg > :nth-child(9n+7) { --g: #ffc83d; } .rg > :nth-child(9n+8) { --g: #4ade80; } .rg > :nth-child(9n+9) { --g: #a78bfa; }
  .rt { --g: var(--acc); text-align: left; font: inherit; color: var(--txt); cursor: pointer; padding: 14px 14px 12px; background: color-mix(in srgb, var(--g) 14%, var(--panel)); border: 0; border-radius: 20px; transition: transform .15s, background .15s; }
  .rt:hover { background: color-mix(in srgb, var(--g) 24%, var(--panel)); transform: translateY(-2px); }
  .rt[aria-pressed='true'] { background: color-mix(in srgb, var(--g) 34%, var(--panel)); box-shadow: 0 0 0 2px var(--g); }
  .rp { color: var(--g); }
  .rn { font-size: 13px; font-weight: 600; }
  .rn small { display: block; font-weight: 400; font-size: 11px; opacity: 0.65; }
  .rp { font-size: 28px; font-weight: 800; margin: 4px 0 2px; letter-spacing: -.02em; }
  .rp small { font-size: 13px; font-weight: 500; opacity: 0.7; }
  .m { height: 6px; border-radius: 9px; background: var(--panel2); overflow: hidden; display: flex; }
  .rc { font-size: 11px; opacity: 0.7; margin-top: 5px; }
  @media (max-width: 640px) { .sum { grid-template-columns: 1fr; } .rg { display: flex; overflow-x: auto; scroll-snap-type: x proximity; padding-bottom: 6px; scrollbar-width: none; } .rt { flex: 0 0 132px; scroll-snap-align: start; } }
</style>
