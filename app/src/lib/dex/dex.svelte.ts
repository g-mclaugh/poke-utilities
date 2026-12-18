import { get } from 'svelte/store';
import { loadJSON } from '../data';
import { loadRoster } from './roster';
import type { RosterRow } from './csv';
import { collection } from '../collection/store';
import { blank, locationGame, HOME, type Mon } from '../collection/types';
import { toast } from '../toast';
import {
  GAMES, REGIONS, VIEWS, VIEW_ORDER, avail, boxesFor, buildModel, gameLabel, gameShort, holderKey, isNat, keysOf, natKey, slotGender, stat, viewList,
  type DexData, type Entry, type Model, type SlotClass, type Status, type ViewId
} from './model';
import { computeAssign, dxClaim, dxWhere, firstVersion, locOk, needsGender, presetRules, rosterSlots, setIds, slotKeyOf, slotKeys, type Assignment, type Pins, type Rules, type Where } from './fill';
import { addSnapshot, countCodes, describeStat, loadProgress, saveProgress, storageKeys, type Codes, type Progress } from './progress';

const UI_KEY = 'shinydex.ui', PIN_KEY = 'shinydex.pins';
const EMPTY_PROGRESS: Progress = { codes: {}, meta: { lastBackup: 0, changes: 0 }, snaps: [], ok: true };
export interface Filters { status: 'all' | 'have' | 'game' | 'miss' | 'evo'; types: Record<string, boolean>; game: string; q: string; region: string }
const noFilters = (): Filters => ({ status: 'all', types: {}, game: '', q: '', region: '' });
export interface Counts { have: number; game: number; evo: number; miss: number; total: number; caught: number }

/** The My dex page's state: the data, the saved settings, the legacy progress codes, the collection, and everything derived from them. */
export class Dex {
  model = $state.raw<Model | null>(null);
  error = $state('');
  roster = $state.raw<RosterRow[]>([]);
  log = $state.raw<Mon[]>([]);

  // settings, saved in localStorage 'shinydex.ui' (the same layout the standalone tracker used)
  view = $state<ViewId>('lite');
  mode = $state<'boxes' | 'grid'>('boxes');
  quick = $state(false);
  rtab = $state<'region' | 'game'>('region');
  kind = $state<'shiny' | 'reg'>('reg');
  /** regular dexes and shiny-only copies: 'show' counts them and shows the shiny picture, 'count' counts them with the regular picture, 'off' does not count them */
  /** National Dex: may a regional form (Alolan Persian) fill the slot of its Pokémon when you have no regular one? */
  natRegional = $state(true);
  regShiny = $state<'show' | 'count' | 'off'>('show');
  scope = $state('home');
  evtBy = $state<Record<string, boolean>>({});
  sep = $state(false);
  dx = $state<Rules>({});
  fill = $state<'auto' | 'manual'>('auto');
  order = $state<string[] | null>(null);

  f = $state<Filters>(noFilters());
  sel = $state.raw<Entry | null>(null);
  progress = $state.raw<Progress>(EMPTY_PROGRESS);
  pins = $state<Pins>({});
  ready = $state(false);

  /* ----- derived ----- */
  rosterIdx = $derived(rosterSlots(this.roster));
  /** the slot key a collection entry would fill ('' when it matches no slot) */
  slotKeyFor = (m: Mon): string => {
    const model = this.model;
    if (!model) return '';
    return slotKeyOf(this.rosterIdx.idx, model.keys, m);
  };
  /** collection entries of dimorphic species with no gender set: the dimorphic dex cannot place them */
  noGender = $derived.by(() => { const model = this.model; return model ? this.log.filter((m) => needsGender(this.rosterIdx.idx, model.keys, m)) : []; });
  logByKey = $derived.by(() => {
    const o: Record<string, Mon[]> = {};
    for (const m of this.log) { const k = this.slotKeyFor(m); if (k) { (o[k] ??= []).push(m); (o[natKey(m.dex)] ??= []).push(m); } }
    return o;
  });
  evtOn = (id: string) => this.evtBy[id] !== false;
  ids = $derived(setIds(this.order));
  where = $derived(dxWhere(this.dx, this.scope));
  claim = $derived(dxClaim(this.dx, this.scope, this.sep));
  anyClaim = $derived(this.ids.some((id) => dxClaim(this.dx, id, this.sep)));
  kindOk = (m: Mon) => (this.kind === 'shiny' ? m.shiny !== false : this.regShiny === 'off' ? m.shiny === false : true);
  assignment = $derived.by<Assignment>(() => {
    const model = this.model;
    if (!model) return { by: {}, used: {} };
    return computeAssign({
      ids: this.ids, pins: this.pins, all: this.log, byKey: this.logByKey, slotKey: this.slotKeyFor, keysOf: (id) => keysOf(model, id),
      kindOk: this.kindOk, evtOn: this.evtOn, manual: this.fill === 'manual', rules: this.dx, legacySep: this.sep
    });
  });
  list = $derived(this.model ? viewList(this.model, this.view, this.scope) : []);
  /** per-slot status, filled in as slots are drawn and thrown away when anything it depends on changes */
  private statuses = $derived.by(() => { void [this.progress, this.assignment, this.model, this.scope, this.kind, this.regShiny, this.natRegional, this.roster]; return new Map<Entry, Status>(); });

  /** the collection entries that fill a National Dex slot: any form of that dex number the current dex's rules allow, favorites and oldest first */
  natMons(e: Entry): Mon[] {
    return (this.logByKey[e.key] ?? []).filter((m) => this.kindOk(m) && (this.natRegional || !this.formMark(m)) && (this.evtOn(this.scope) || !m.event) && locOk(m, this.scope, this.where))
      // the Pokémon's own form first, a regional form only when nothing else fills the slot; in a regular dex a regular copy before a shiny one
      .sort((a, b) => (a.form ? 1 : 0) - (b.form ? 1 : 0) || (this.kind === 'reg' ? (a.shiny === false ? 0 : 1) - (b.shiny === false ? 0 : 1) : 0) || (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || (a.added || 0) - (b.added || 0));
  }
  /** the slot (of the other lists) whose picture matches the form of a collection entry that fills a National Dex slot */
  natShow(m: Mon, e: Entry): Entry {
    const k = this.rosterIdx.idx.get(`${m.dex}:${/^\d+$/.test(m.form || '') ? m.form : '0'}`);
    return (k && this.model?.natSibs.get(e.dexN)?.find((x) => x.key === k)) || e;
  }
  /** short corner mark for a regional form that fills a slot ('' for the regular form) */
  formMark(m: Mon): string {
    if (!m.form) return '';
    const l = this.roster.find((r) => r.d === m.dex && r.f === m.form)?.l ?? '';
    return /^alolan/i.test(l) ? 'A' : /^galarian/i.test(l) ? 'G' : /^hisuian/i.test(l) ? 'H' : /^paldean/i.test(l) ? 'P' : '';
  }
  logFor(e: Entry): Mon[] {
    if (isNat(e)) return this.natMons(e);
    const A = this.assignment.by[this.scope] ?? {}, out: Mon[] = [];
    for (const k of slotKeys(e.key, e.master)) if (A[k]) out.push(A[k]);
    return out;
  }
  statusOf(e: Entry): Status {
    const cache = this.statuses;
    let s = cache.get(e);
    if (!s) {
      const model = this.model!;
      // a National Dex slot is also filled by an old progress mark on any form of that number
      const st = isNat(e) ? ((model.natSibs.get(e.dexN) ?? []).map((x) => stat(this.progress.codes[holderKey(model, x, this.progress.codes)])).sort((a, b) => (b.k === 'have' ? 2 : b.k === 'pend' ? 1 : 0) - (a.k === 'have' ? 2 : a.k === 'pend' ? 1 : 0))[0] ?? stat('')) : stat(this.progress.codes[holderKey(model, e, this.progress.codes)]);
      if (st.k === 'have') s = { cls: 'have', text: 'In Home, complete', tag: '' };
      else if (st.k === 'pend') s = { cls: st.evo ? 'evo' : 'game', text: describeStat(st), tag: st.code ?? '' };
      else {
        const l = this.logFor(e);
        if (!l.length) s = { cls: 'miss', text: 'Missing', tag: '' };
        else {
          const m = l[0], lg = locationGame(m.location ?? '');
          // in the Home dex, a copy kept in a game (or elsewhere) is caught but not in Home yet
          if (this.scope === 'home' && lg !== 'home') s = { cls: 'game', text: `Caught, kept in ${m.location}`, tag: lg === 'other' ? (m.location === 'Pokémon GO' ? 'GO' : '···') : gameShort(lg) };
          else {
            const fm = isNat(e) ? this.formMark(m) : '';
            s = { cls: 'have', text: (this.scope === 'home' ? 'In Home, complete' : 'In your collection') + (fm ? ` (${m.form ? this.roster.find((r) => r.d === m.dex && r.f === m.form)?.l : ''})` : ''), tag: l.find((x) => x.tag)?.tag ?? fm };
          }
        }
      }
      if (s.cls !== 'miss') {
        const l = this.logFor(e);
        if (l.length) {
          if (this.kind === 'reg' && l.every((x) => x.shiny !== false)) s.shiny = true;
          if (isNat(e)) s.show = this.natShow(l[0], e);
        }
      }
      cache.set(e, s);
    }
    return s;
  }
  /** which picture a slot shows: the shiny one when a regular dex is filled only by shiny copies (unless that is switched off) */
  spriteKind(s: Status): 'shiny' | 'reg' { return this.kind === 'reg' && s.shiny && this.regShiny === 'show' ? 'shiny' : this.kind; }
  counts(list: Entry[]): Counts {
    const c = { have: 0, game: 0, evo: 0, miss: 0, total: list.length, caught: 0 };
    for (const e of list) c[this.statusOf(e).cls]++;
    c.caught = c.have + c.game + c.evo;
    return c;
  }
  viewCounts(id: ViewId) { return this.model ? this.counts(viewList(this.model, id, this.scope)) : null; }
  availIn(e: Entry, gid: string) { return this.model ? avail(this.model, e, gid) : ''; }

  anyFilter = $derived(this.f.status !== 'all' || !!this.f.game || !!this.f.q || !!this.f.region || Object.values(this.f.types).some(Boolean));
  match(e: Entry): boolean {
    const f = this.f, k = this.statusOf(e).cls;
    if (f.status === 'have' && k === 'miss') return false;
    if (f.status === 'miss' && k !== 'miss') return false;
    if (f.status === 'evo' && k !== 'evo') return false;
    if (f.status === 'game' && k !== 'game') return false;
    const tk = Object.keys(f.types).filter((t) => f.types[t]);
    if (tk.length && !e.types.some((t) => f.types[t])) return false;
    if (f.game && !this.availIn(e, f.game)) return false;
    if (f.region && e.region !== f.region) return false;
    if (f.q && !e.hay.includes(f.q.toLowerCase())) return false;
    return true;
  }
  filtered = $derived.by(() => { void [this.f.status, this.f.game, this.f.q, this.f.region, this.f.types, this.statuses]; return this.list.filter((e) => this.match(e)); });
  boxes = $derived(this.model ? boxesFor(this.model, this.view, this.scope) : []);
  /** is any collection entry stored the old way (progress codes)? */
  legacyCount = $derived(countCodes(this.progress.codes).total);
  hasEvo = $derived(this.list.some((e) => this.statusOf(e).cls === 'evo'));
  hasGame = $derived(this.list.some((e) => this.statusOf(e).cls === 'game'));

  /* ----- loading and saving ----- */
  private disposers: (() => void)[] = [];
  init(): () => void {
    try {
      const u = JSON.parse(localStorage.getItem(UI_KEY) || '{}');
      if (u.view && (VIEWS as readonly { id: string }[]).some((v) => v.id === u.view)) this.view = u.view;
      if (u.mode === 'grid') this.mode = 'grid';
      if (u.quick) this.quick = true;
      if (u.rtab === 'game') this.rtab = 'game';
      if (u.kind === 'reg' || u.kind === 'shiny') this.kind = u.kind;
      if (u.natRegional === false) this.natRegional = false;
      if (u.regShiny === 'count' || u.regShiny === 'off') this.regShiny = u.regShiny;
      if (u.evtBy && typeof u.evtBy === 'object') this.evtBy = u.evtBy;
      if (u.evt === false) this.evtBy = { ...this.evtBy, home: false };
      if (u.sep) this.sep = true;
      if (u.dx && typeof u.dx === 'object') this.dx = u.dx;
      if (u.fill === 'manual') this.fill = 'manual';
      if (Array.isArray(u.order)) this.order = u.order;
      if (typeof u.scope === 'string' && /^[a-z0-9]+$/.test(u.scope)) this.scope = u.scope;
    } catch { /* keep defaults */ }
    try { this.pins = JSON.parse(localStorage.getItem(PIN_KEY) || '{}') || {}; } catch { this.pins = {}; }
    this.loadSet();
    const unsub = collection.subscribe((l) => (this.log = l));
    loadRoster().then((r) => (this.roster = r)).catch(() => {});
    loadJSON<DexData>('data/dex_tracker.json').then((d) => { this.model = buildModel(d); this.ready = true; }).catch((e) => (this.error = String(e?.message ?? e)));
    const onStorage = (ev: StorageEvent) => {
      const K = storageKeys(this.kind, this.scope);
      if (ev.key === K.codes || ev.key === K.meta) this.loadSet();
      if (ev.key === PIN_KEY) { try { this.pins = JSON.parse(ev.newValue || '{}') || {}; } catch { /* ignore */ } }
    };
    window.addEventListener('storage', onStorage);
    return () => { unsub(); window.removeEventListener('storage', onStorage); this.disposers.forEach((d) => d()); };
  }
  loadSet() { this.progress = loadProgress(this.kind, this.scope); }
  saveUi() {
    try { localStorage.setItem(UI_KEY, JSON.stringify({ view: this.view, mode: this.mode, quick: this.quick, rtab: this.rtab, kind: this.kind, regShiny: this.regShiny, natRegional: this.natRegional, scope: this.scope, evtBy: this.evtBy, sep: this.sep, dx: this.dx, fill: this.fill, order: this.order })); } catch { /* storage unavailable */ }
  }
  private savePins() { try { localStorage.setItem(PIN_KEY, JSON.stringify(this.pins)); } catch { /* storage unavailable */ } }

  /* ----- actions ----- */
  setSet(kind: 'shiny' | 'reg', scope: string) {
    this.kind = kind; this.scope = scope; this.f.game = ''; this.f.region = ''; this.sel = null; this.loadSet();
  }
  setView(v: ViewId) { this.view = v; this.sel = null; }
  clearFilters() { this.f = noFilters(); }
  toggleType(t: string) { this.f.types = { ...this.f.types, [t]: !this.f.types[t] }; }
  setWhere(w: Where) { this.dx = { ...this.dx, [this.scope]: { ...this.dx[this.scope], where: w } }; }
  toggleClaim() { this.dx = { ...this.dx, [this.scope]: { ...this.dx[this.scope], claim: !this.claim } }; }
  toggleEvt() { this.evtBy = { ...this.evtBy, [this.scope]: !this.evtOn(this.scope) }; }
  preset(p: 'home' | 'homegames' | 'games') {
    const r = presetRules(p, this.ids);
    this.dx = r.rules; this.sep = false;
    if (r.order) this.order = r.order;
  }
  moveOrder(id: string, d: number) {
    const o = [...this.ids], i = o.indexOf(id), j = i + d;
    if (i < 0 || j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    this.order = o;
  }
  pin(m: Mon, scope = this.scope) { const k = this.slotKeyFor(m); if (!k) return; this.pins = { ...this.pins, [scope]: { ...this.pins[scope], [k]: m.id } }; this.savePins(); }
  unpin(k: string) { const p = { ...this.pins[this.scope] }; delete p[k]; this.pins = { ...this.pins, [this.scope]: p }; this.savePins(); }
  removeFromCollection(id: string) { const before = get(collection); collection.set(before.filter((m) => m.id !== id)); toast('Removed from your collection', { label: 'Undo', fn: () => collection.set(before) }); }

  /** Prefill for the shared add form, for a slot */
  addDraft(e: Entry): Partial<Mon> | null {
    const b = e.key.replace(/-f$/, ''), rv = this.rosterIdx.rev.get(b);
    if (!rv || !this.model) return null;
    // the dimorphic dex's female slot is for a female, its regular slot for a male
    const g = e.g === '-f' ? 'F' : slotGender(this.model.keys, e.key, e.master);
    return { dex: rv.d, species: rv.n, form: rv.f, gender: g, shiny: this.kind === 'shiny', location: this.scope !== 'home' && this.where === 'game' ? firstVersion(this.scope) : '' };
  }

  /* legacy progress codes */
  clearMark(key: string) {
    let p = addSnapshot(this.kind, this.scope, this.progress, 'Before clearing a mark');
    const codes = { ...p.codes }; delete codes[key];
    p = { ...p, codes, meta: { ...p.meta, changes: p.meta.changes + 1 } };
    saveProgress(this.kind, this.scope, p); this.progress = p;
  }
  applyCodes(codes: Codes, why: string) {
    let p = addSnapshot(this.kind, this.scope, this.progress, why);
    p = { ...p, codes, meta: { ...p.meta, changes: p.meta.changes + 1 } };
    saveProgress(this.kind, this.scope, p); this.progress = p; this.sel = null;
  }
  markBackedUp() { const p = { ...this.progress, meta: { lastBackup: Date.now(), changes: 0 } }; saveProgress(this.kind, this.scope, p); this.progress = p; }
  /** Turn legacy progress codes into collection entries. Returns how many were added (or already there), or -1 if the browser would not save. */
  migrate(): number {
    const model = this.model;
    if (!model) return 0;
    const made: Mon[] = [], left: Codes = {}, now = Date.now();
    let dropped = 0;
    for (const k of Object.keys(this.progress.codes)) {
      const c = this.progress.codes[k], st = stat(c), rv = this.rosterIdx.rev.get(k.replace(/-f$/, ''));
      if ((st.k !== 'have' && st.k !== 'pend') || !rv || !model.keys.has(k)) { left[k] = c; continue; }
      if (this.logByKey[k]?.length) { dropped++; continue; }
      made.push({ ...blank(), id: 'dx' + now.toString(36) + made.length, dex: rv.d, species: rv.n, form: rv.f, gender: slotGender(model.keys, k), added: now - made.length, tag: st.k === 'pend' ? String(c).trim() : '', shiny: true });
    }
    if (!made.length && !dropped) return 0;
    const before = get(collection);
    try { collection.set([...made, ...before]); } catch { return -1; }
    this.applyCodes(left, 'Before moving the dex into the collection');
    if (this.fill === 'manual') for (const m of made) this.pin(m, 'home');
    return made.length + dropped;
  }

  gameLabel = gameLabel;
}

export { GAMES, REGIONS, VIEWS, VIEW_ORDER, HOME, locOk };
export type { SlotClass };
