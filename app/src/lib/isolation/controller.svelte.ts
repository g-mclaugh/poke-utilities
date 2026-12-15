import { get } from 'svelte/store';
import { loadTerrain } from '../outbreak/terrain';
import type { AppData, RegionKey } from '../outbreak/types';
import { players } from '../stores';
import { analyze, type AnalyzeOut } from './analyze';
import { bestType, buildIso, comps, withTarget, type IsoIndex } from './engine';
import { evoItems, missNames, statusInfo, type MissName } from './extras';
import type { Ctx, IsoApp, TimeKey, Version } from './types';
import type { Zone } from './zones';

/** All state of the isolation hunter page. Methods mutate and re-run the analysis; components only read. */
export class IsoController {
  readonly app: IsoApp;
  readonly idx: IsoIndex;
  ver = $state<Version>('scarlet');
  time = $state<TimeKey>('any');
  margin = $state(0);
  maxComp = $state(0);
  userSet = $state(false);
  autoNear = $state(false);
  region = $state<RegionKey>('paldea');
  target = $state<{ n: string; keys: string[] } | null>(null);
  type = $state('');
  noSpawn = $state<MissName | null>(null);
  selN = $state<number | null>(null);
  browse = $state<string | null>(null);
  browseAll = $state<string | null>(null);
  out = $state.raw<AnalyzeOut | null>(null);
  /** bumped whenever the map should re-center on the selected zone */
  fly = $state(0);
  busy = $state(false);
  private token = 0;

  constructor(app: IsoApp) { this.app = app; this.idx = buildIso(app); }

  ctx = $derived<Ctx | null>(this.target ? { ver: this.ver, time: this.time, type: this.type, target: this.target } : null);
  zones = $derived<Zone[]>(this.out ? this.out.sets[this.region].zones : []);
  sel = $derived(this.selN == null ? null : (this.zones.find((z) => z.n === this.selN) ?? null));
  maxC = $derived(this.out?.maxC ?? 0);
  total = $derived(this.out ? Object.values(this.out.counts).reduce((a, b) => a + b, 0) : 0);
  get status() { return this.ctx && this.out ? statusInfo(this.app, this.idx, this.ctx, this.out.results) : null; }
  get evoDex() { return this.noSpawn ? this.noSpawn.dex : this.target ? this.app.species[this.target.keys[0]].dex : 0; }
  get evo() {
    if (!this.evoDex) return null;
    const ctx = this.ctx ?? ({ ver: this.ver, time: this.time, type: '', target: { n: '', keys: [] } } as Ctx);
    return evoItems(this.app, this.idx, ctx, this.evoDex);
  }
  get players() { return get(players); }

  private terr = (r: RegionKey) => loadTerrain(this.app as unknown as AppData, r);

  async refresh(keepSel = false) {
    const ctx = this.ctx;
    if (!ctx) { this.out = null; this.selN = null; return; }
    const my = ++this.token;
    this.busy = true;
    const o = await analyze(this.app, this.idx, this.terr, { ctx, region: this.region, margin: this.margin, maxComp: this.maxComp, userSet: this.userSet, autoNear: this.autoNear, keepSel });
    if (my !== this.token) return; // a newer refresh superseded this one
    this.busy = false;
    this.maxComp = o.maxComp; this.autoNear = o.autoNear; this.region = o.region; this.out = o;
    const zs = o.sets[this.region].zones;
    if (!keepSel || !zs.some((z) => z.n === this.selN)) { this.selN = zs.length ? zs[0].n : null; if (zs.length) this.fly++; }
  }

  setVer(v: Version) { this.ver = v; this.refresh(); }
  setTime(t: TimeKey) { this.time = t; this.refresh(); }
  setMargin(m: number) { this.margin = m; this.refresh(true); }
  setMaxComp(n: number) { this.maxComp = n; this.autoNear = false; this.userSet = true; this.refresh(true); }
  minComp() { this.userSet = false; this.autoNear = false; this.maxComp = 0; this.refresh(true); }
  setRegion(r: RegionKey) { this.region = r; const zs = this.out?.sets[r].zones ?? []; this.selN = zs.length ? zs[0].n : null; if (zs.length) this.fly++; }
  select(n: number | null, fly = false) { this.selN = n; if (fly && n != null) this.fly++; }

  setTarget(n: string, forceType?: string) {
    const keys = this.idx.byName[n];
    if (!keys) return;
    this.noSpawn = null;
    const types = [...new Set(keys.flatMap((k) => this.app.species[k].types))];
    const base: Ctx = { ver: this.ver, time: this.time, type: '', target: { n, keys } };
    this.target = { n, keys };
    this.type = forceType && types.includes(forceType) ? forceType : bestType(this.app, this.idx, base, n);
    this.selN = null; this.userSet = false;
    this.refresh();
  }
  setType(t: string) { this.type = t; this.userSet = false; this.refresh(); }
  showNoSpawn(dex: number) {
    this.noSpawn = missNames.find((m) => m.dex === dex) ?? null;
    this.target = null; this.out = null; this.selN = null;
  }
  /** jump to a (version, time, type) combination suggested by the "where is it available" buttons */
  switchTo(v: Version, tm: TimeKey, ty: string) {
    this.ver = v; this.time = tm; this.userSet = false;
    if (this.target && this.app.species[this.target.keys[0]].types.includes(ty)) this.type = ty;
    this.refresh();
  }
  toggleBrowse(t: string) { this.browse = this.browse === t ? null : t; }
  zoneComps(z: Zone) { return this.ctx ? comps(this.app, this.ctx, z.info) : []; }
  ctxFor(over: Partial<Ctx> = {}): Ctx { return withTarget({ ver: this.ver, time: this.time, type: this.type, target: this.target ?? { n: '', keys: [] } }, this.target?.n ?? '', this.idx, over); }
}
