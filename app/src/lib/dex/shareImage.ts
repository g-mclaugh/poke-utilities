import { asset } from '../config';
import { REGIONS, VIEWS, gameLabel, type Entry } from './model';
import type { Dex } from './dex.svelte';

/** Draws a picture summarising the dex that is open (set, view, region/game): headline numbers, a bar, and every Pokémon, lit up when owned. Status/search/type filters are ignored on purpose. */
const C = { bg: '#0e1220', panel: '#171c30', line: '#2a3150', txt: '#eef1ff', mut: '#98a1c4', gold: '#f6c453', teal: '#3fd8c3', evo: '#b794ff' };
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const W = 1400, PAD = 40, SRC = 96;

export interface ShareInfo { title: string; subtitle: string; list: Entry[] }

/** The ball shown by the title: it changes with progress. Drawn in code so the picture needs no extra file. */
export const ballFor = (pct: number) => (pct >= 100 ? 'Master Ball' : pct > 75 ? 'Premier Ball' : pct > 50 ? 'Ultra Ball' : pct > 25 ? 'Great Ball' : 'Poké Ball');
function ball(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, kind: string) {
  const ink = '#1b1f33', th = { 'Poké Ball': ['#ee3b3b', '#f4f6ff'], 'Great Ball': ['#3b7ee6', '#f4f6ff'], 'Ultra Ball': ['#2a2d3a', '#f4f6ff'], 'Premier Ball': ['#f4f6ff', '#f4f6ff'], 'Master Ball': ['#8a4fd0', '#f4f6ff'] }[kind] ?? ['#ee3b3b', '#f4f6ff'];
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = th[0]; g.fillRect(cx - r, cy - r, r * 2, r);
  g.fillStyle = th[1]; g.fillRect(cx - r, cy, r * 2, r);
  g.fillStyle = kind === 'Premier Ball' ? '#d83a3a' : ink; g.fillRect(cx - r, cy - r * 0.1, r * 2, r * 0.2);
  g.lineWidth = r * 0.1;
  if (kind === 'Great Ball') { g.fillStyle = '#ee3b3b'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * r * 0.62, cy - r * 0.42, r * 0.2, r * 0.38, s * -0.5, 0, 7); g.fill(); } }
  if (kind === 'Ultra Ball') { g.fillStyle = '#f6c453'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * r * 0.55, cy - r * 0.55, r * 0.16, r * 0.4, s * -0.3, 0, 7); g.fill(); } }
  if (kind === 'Master Ball') { g.fillStyle = '#ec7fc5'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * r * 0.55, cy - r * 0.5, r * 0.2, 0, 7); g.fill(); } }
  if (kind === 'Premier Ball') { g.fillStyle = '#d83a3a'; g.fillRect(cx - r, cy - r * 0.48, r * 2, r * 0.14); }
  g.restore();
  g.strokeStyle = ink; g.lineWidth = r * 0.12; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#f4f6ff'; g.beginPath(); g.arc(cx, cy, r * 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
}

/** What the picture will cover: the open view, narrowed by the region or game chosen in the summary tiles. */
export function shareInfo(dex: Dex, trainer = ''): ShareInfo {
  const v = VIEWS.find((x) => x.id === dex.view)!;
  const region = REGIONS.find((r) => r.id === dex.f.region);
  const game = dex.f.game, home = dex.scope === 'home';
  const list = dex.list.filter((e) => (!dex.f.region || e.region === dex.f.region) && (!home || !game || !!dex.availIn(e, game)));
  const parts: string[] = [];
  if (region) parts.push(region.name);
  if (home && game) parts.push(`Available in ${gameLabel(game)}`);
  parts.push(home ? 'Pokémon Home' : gameLabel(dex.scope));
  const name = trainer.trim(), base = (dex.kind === 'reg' ? v.label.replace(/^Shiny /, '') : v.label);
  return { title: name ? `${name}'s ${base}` : base, subtitle: parts.join(' · '), list };
}

const loadImg = (url: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not load the sprite sheet')); i.src = url; });
const fmt = (n: number) => n.toLocaleString('en-US');
function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.roundRect(x, y, w, h, r); }

export type ShareStyle = 'simple' | 'advanced';

/** The at-a-glance card: ball, name, one big number, a bar, and three counts. No Pokémon grid. */
function renderSimple(dex: Dex, info: ShareInfo): HTMLCanvasElement {
  const { title, subtitle, list } = info, c = dex.counts(list), n = Math.max(list.length, 1), home = dex.scope === 'home';
  const pct = c.total ? Math.round((c.caught / c.total) * 1000) / 10 : 0, SW = 1080, SH = 540;
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
  const g = cv.getContext('2d')!;
  g.fillStyle = C.bg; g.fillRect(0, 0, SW, SH);
  g.fillStyle = C.panel; rr(g, 24, 24, SW - 48, SH - 48, 28); g.fill();
  ball(g, 140, 150, 80, ballFor(pct));
  const tx = 260;
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = C.txt; g.font = `800 46px ${FONT}`; g.fillText((dex.kind === 'shiny' ? '✨ ' : '') + title, tx, 140, SW - tx - 60);
  g.fillStyle = C.mut; g.font = `500 26px ${FONT}`; g.fillText(subtitle, tx, 182, SW - tx - 60);
  g.fillStyle = C.gold; g.font = `800 120px ${FONT}`; g.fillText(`${pct % 1 ? pct.toFixed(1) : pct}%`, 70, 350);
  const pw = g.measureText(`${pct % 1 ? pct.toFixed(1) : pct}%`).width;
  g.fillStyle = C.txt; g.font = `700 40px ${FONT}`; g.fillText(`${fmt(c.caught)} / ${fmt(c.total)}`, 70 + pw + 36, 332);
  g.fillStyle = C.mut; g.font = `500 24px ${FONT}`; g.fillText('collected', 70 + pw + 36, 364);
  const bx = 70, by = 392, bw = SW - 140, bh = 22;
  g.fillStyle = C.bg; rr(g, bx, by, bw, bh, 11); g.fill();
  g.save(); rr(g, bx, by, bw, bh, 11); g.clip();
  let x = bx;
  for (const [v, col] of [[c.have, C.gold], [c.game, C.teal], [c.evo, C.evo]] as const) { const w = (v / n) * bw; g.fillStyle = col; g.fillRect(x, by, w, bh); x += w; }
  g.restore();
  g.font = `600 24px ${FONT}`; g.fillStyle = C.mut;
  g.fillText(`${fmt(c.miss)} to go`, bx, 460);
  g.textAlign = 'right'; g.font = `500 20px ${FONT}`; g.fillText('PokéUtilities', SW - 70, 460); g.textAlign = 'left';
  void home;
  return cv;
}

export async function renderShare(dex: Dex, trainer = '', style: ShareStyle = 'simple'): Promise<HTMLCanvasElement> {
  const m = dex.model!, info = shareInfo(dex, trainer), { title, subtitle, list } = info;
  if (style === 'simple') return renderSimple(dex, info);
  const sheet = await loadImg(asset(dex.kind === 'reg' ? 'dex-sprites/sprites-regular.webp' : 'dex-sprites/sprites-shiny.webp'));
  const c = dex.counts(list), n = Math.max(list.length, 1), home = dex.scope === 'home';
  // the cell size that makes the grid roughly as tall as it is wide, within sensible limits
  const inner = W - PAD * 2, cell = Math.max(36, Math.min(80, Math.floor(Math.sqrt((inner * 1000) / n)))), cols = Math.floor(inner / cell), rows = Math.ceil(n / cols);
  const gridW = cols * cell, gx = Math.round((W - gridW) / 2), top = 250, H = top + rows * cell + 80;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);

  // header
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  ball(g, PAD + 34, 74, 34, ballFor(c.total ? (c.caught / c.total) * 100 : 0));
  const tx = PAD + 88;
  g.fillStyle = C.txt; g.font = `800 40px ${FONT}`; g.fillText((dex.kind === 'shiny' ? '✨ ' : '') + title, tx, 70);
  g.fillStyle = C.mut; g.font = `500 22px ${FONT}`; g.fillText(subtitle, tx, 104);
  const pct = c.total ? Math.round((c.caught / c.total) * 1000) / 10 : 0;
  g.fillStyle = C.txt; g.font = `800 64px ${FONT}`; g.fillText(fmt(c.caught), PAD, 182);
  const bw = g.measureText(fmt(c.caught)).width;
  g.fillStyle = C.mut; g.font = `500 26px ${FONT}`; g.fillText(`of ${fmt(c.total)}  ·  ${pct}%`, PAD + bw + 14, 182);
  // progress bar and legend
  const bx = PAD, by = 202, bwid = inner, bh = 14;
  g.fillStyle = C.panel; rr(g, bx, by, bwid, bh, 7); g.fill();
  g.save(); rr(g, bx, by, bwid, bh, 7); g.clip();
  let x = bx;
  for (const [v, col] of [[c.have, C.gold], [c.game, C.teal], [c.evo, C.evo]] as const) { const w = (v / n) * bwid; g.fillStyle = col; g.fillRect(x, by, w, bh); x += w; }
  g.restore();
  const legend: [string, string, number][] = [[C.gold, home ? 'complete in Home' : 'in collection', c.have]];
  if (c.game) legend.push([C.teal, home ? 'kept in a game' : 'caught', c.game]);
  if (c.evo) legend.push([C.evo, 'need evolving', c.evo]);
  legend.push([C.line, 'missing', c.miss]);
  g.font = `500 18px ${FONT}`; let lx = PAD;
  for (const [col, t, v] of legend) {
    g.fillStyle = col; g.beginPath(); g.arc(lx + 6, 238, 6, 0, 7); g.fill();
    g.fillStyle = C.txt; g.font = `700 18px ${FONT}`; g.fillText(fmt(v), lx + 20, 244);
    const vw = g.measureText(fmt(v)).width;
    g.fillStyle = C.mut; g.font = `500 18px ${FONT}`; g.fillText(t, lx + 28 + vw, 244);
    lx += 28 + vw + g.measureText(t).width + 26;
  }

  // grid
  const ghost = document.createElement('canvas'); ghost.width = ghost.height = SRC;
  const gg = ghost.getContext('2d')!;
  list.forEach((e, i) => {
    const cx = gx + (i % cols) * cell, cy = top + Math.floor(i / cols) * cell, s = dex.statusOf(e).cls;
    const col = s === 'have' ? C.gold : s === 'game' ? C.teal : s === 'evo' ? C.evo : '';
    if (col) { g.save(); g.globalAlpha = 0.16; g.fillStyle = col; rr(g, cx + 2, cy + 2, cell - 4, cell - 4, 8); g.fill(); g.globalAlpha = 1; g.strokeStyle = col; g.lineWidth = 1.5; rr(g, cx + 2, cy + 2, cell - 4, cell - 4, 8); g.stroke(); g.restore(); }
    else { g.fillStyle = C.panel; rr(g, cx + 2, cy + 2, cell - 4, cell - 4, 8); g.fill(); }
    if (!e.sp) return;
    const sx = e.sp.x * SRC, sy = e.sp.y * SRC, pad = Math.round(cell * 0.04), d = cell - pad * 2;
    if (s === 'miss') {
      gg.clearRect(0, 0, SRC, SRC); gg.globalCompositeOperation = 'source-over'; gg.drawImage(sheet, sx, sy, SRC, SRC, 0, 0, SRC, SRC);
      gg.globalCompositeOperation = 'source-in'; gg.fillStyle = '#fff'; gg.fillRect(0, 0, SRC, SRC);
      g.globalAlpha = 0.14; g.drawImage(ghost, 0, 0, SRC, SRC, cx + pad, cy + pad, d, d); g.globalAlpha = 1;
    } else g.drawImage(sheet, sx, sy, SRC, SRC, cx + pad, cy + pad, d, d);
  });
  void m;

  g.fillStyle = C.mut; g.font = `500 17px ${FONT}`; g.textAlign = 'left';
  g.fillText('PokéUtilities · g-mclaugh.github.io/poke-utilities', PAD, H - 30);
  g.textAlign = 'right'; g.fillText(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }), W - PAD, H - 30);
  return cv;
}

export const toBlob = (cv: HTMLCanvasElement) => new Promise<Blob>((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture'))), 'image/png'));
export const shareFileName = (title: string, subtitle: string) => (title + ' ' + subtitle).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png';
