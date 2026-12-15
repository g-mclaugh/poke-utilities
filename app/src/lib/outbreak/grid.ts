import { N } from './constants';

/** Separable box dilation: out[p]=1 if any mask pixel lies within r (square window). */
export function dilate(m: Uint8Array, r: number): Uint8Array {
  if (r <= 0) return m.slice();
  const t = new Int32Array(N * N), o = new Uint8Array(N * N), pre = new Int32Array(N + 1);
  for (let y = 0; y < N; y++) {
    pre[0] = 0;
    for (let x = 0; x < N; x++) pre[x + 1] = pre[x] + m[y * N + x];
    for (let x = 0; x < N; x++) t[y * N + x] = pre[Math.min(N, x + r + 1)] - pre[Math.max(0, x - r)];
  }
  for (let x = 0; x < N; x++) {
    pre[0] = 0;
    for (let y = 0; y < N; y++) pre[y + 1] = pre[y] + t[y * N + x];
    for (let y = 0; y < N; y++) o[y * N + x] = pre[Math.min(N, y + r + 1)] - pre[Math.max(0, y - r)] > 0 ? 1 : 0;
  }
  return o;
}

/** Outline of a mask (pixels with an empty neighbor within 2px). */
export function edge(m: Uint8Array): Uint8Array {
  const e = new Uint8Array(N * N);
  for (let y = 2; y < N - 2; y++)
    for (let x = 2; x < N - 2; x++) {
      const i = y * N + x;
      if (m[i] && (!m[i - 1] || !m[i + 1] || !m[i - N] || !m[i + N] || !m[i - 2] || !m[i + 2] || !m[i - 2 * N] || !m[i + 2 * N])) e[i] = 1;
    }
  return e;
}

export interface Blob { x: number; y: number; n: number }

/** Biggest connected blobs of a mask (4x downsampled) -> pin anchors in map-px. */
export function blobs(m: Uint8Array, k: number): Blob[] {
  const G = N / 4, seen = new Uint8Array(G * G), g = new Uint8Array(G * G);
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      let s = 0;
      for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) s += m[(y * 4 + dy) * N + x * 4 + dx];
      g[y * G + x] = s >= 8 ? 1 : 0;
    }
  const out: number[][] = [];
  for (let i = 0; i < G * G; i++) {
    if (!g[i] || seen[i]) continue;
    const st = [i], cells: number[] = [];
    seen[i] = 1;
    while (st.length) {
      const c = st.pop()!;
      cells.push(c);
      const x = c % G, y = (c / G) | 0;
      for (const n of [x > 0 ? c - 1 : -1, x < G - 1 ? c + 1 : -1, y > 0 ? c - G : -1, y < G - 1 ? c + G : -1])
        if (n >= 0 && g[n] && !seen[n]) { seen[n] = 1; st.push(n); }
    }
    out.push(cells);
  }
  out.sort((a, b) => b.length - a.length);
  return out
    .filter((c, i) => c.length >= 12 && (i < k || c.length >= out[0].length * 0.25))
    .slice(0, k)
    .map((c) => {
      const cx = c.reduce((s, q) => s + (q % G), 0) / c.length, cy = c.reduce((s, q) => s + ((q / G) | 0), 0) / c.length;
      let best = c[0], bd = 1e9;
      for (const q of c) { const dd = (q % G - cx) ** 2 + (((q / G) | 0) - cy) ** 2; if (dd < bd) { bd = dd; best = q; } }
      return { x: (best % G) * 4 + 2, y: ((best / G) | 0) * 4 + 2, n: c.length * 16 };
    });
}
