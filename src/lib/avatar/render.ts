/**
 * Valeria's Creds pixel avatars: layered parts on a 75 x 75 grid, drawn in the browser.
 * A direct port of the Python renderer the look was designed with (pix3.py), so every pixel matches.
 * Layer order: background -> body and clothes -> back hair (or hijab drape) -> neck -> ears -> face ->
 * eyes, nose, lips -> fringe (or hijab front) -> hats -> accessories.
 */
export const N = 75;
const CX = 37.5;
type Mask = Uint8Array;
type Pt = [number, number];

// ---------------------------------------------------------------- numbers and colours (match Python)
/** Python's round(): halves go to the even neighbour. */
function pyRound(v: number) {
  const f = Math.floor(v), d = v - f;
  if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
  return d > 0.5 ? f + 1 : f;
}
const mod1 = (v: number) => ((v % 1) + 1) % 1;
function rgb(h: string): [number, number, number] {
  const s = h.replace("#", "");
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
function hx(c: number[]) {
  return "#" + c.map((v) => Math.max(0, Math.min(255, pyRound(v))).toString(16).padStart(2, "0")).join("");
}
export function mix(a: string, b: string, t: number) {
  const A = rgb(a), B = rgb(b);
  return hx([0, 1, 2].map((i) => A[i] * (1 - t) + B[i] * t));
}
function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx;
  if (mx === mn) return [0, 0, v];
  const s = (mx - mn) / mx;
  const rc = (mx - r) / (mx - mn), gc = (mx - g) / (mx - mn), bc = (mx - b) / (mx - mn);
  let h: number;
  if (r === mx) h = bc - gc;
  else if (g === mx) h = 2 + rc - bc;
  else h = 4 + gc - rc;
  return [mod1(h / 6), s, v];
}
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  if (s === 0) return [v, v, v];
  let i = Math.trunc(h * 6);
  const f = h * 6 - i, p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
  i = i % 6;
  return ([[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]] as [number, number, number][])[i];
}
function hsv(h: string, dh = 0, ds = 1, dv = 1) {
  const [r, g, b] = rgb(h).map((x) => x / 255);
  const [H, S, V] = rgbToHsv(r, g, b);
  const out = hsvToRgb(mod1(H + dh), Math.max(0, Math.min(1, S * ds)), Math.max(0, Math.min(1, V * dv)));
  return hx(out.map((x) => x * 255));
}
type Tones = { o: string; d: string; b: string; m: string; l: string };
function tones(base: string): Tones {
  return { o: hsv(base, -0.02, 1.15, 0.42), d: hsv(base, -0.01, 1.08, 0.72), b: base, m: hsv(base, 0.01, 0.92, 1.16), l: hsv(base, 0.02, 0.72, 1.34) };
}

// ---------------------------------------------------------------- masks
const mk = (f: (x: number, y: number) => boolean): Mask => {
  const m = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (f(x + 0.5, y + 0.5)) m[y * N + x] = 1;
  return m;
};
/** Shapes are the same on every avatar, so each one is worked out once and reused (masks are never changed in place). */
const shapes = new Map<string, Mask>();
const memo = (key: string, f: () => Mask) => { let m = shapes.get(key); if (!m) { m = f(); shapes.set(key, m); } return m; };
const ell = (cx: number, cy: number, rx: number, ry: number) => memo(`e${cx},${cy},${rx},${ry}`, () => mk((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1));
const rect = (x0: number, y0: number, x1: number, y1: number) => memo(`r${x0},${y0},${x1},${y1}`, () => mk((x, y) => x >= x0 && x < x1 && y >= y0 && y < y1));
const rows = (f: (y: number) => boolean) => { const m = new Uint8Array(N * N); for (let y = 0; y < N; y++) if (f(y + 0.5)) m.fill(1, y * N, y * N + N); return m; };
const cols = (f: (x: number) => boolean) => { const m = new Uint8Array(N * N); for (let x = 0; x < N; x++) if (f(x + 0.5)) for (let y = 0; y < N; y++) m[y * N + x] = 1; return m; };
function poly(p: Pt[]): Mask {
  return memo("p" + p.join(";"), () => mk((x, y) => {
    let inside = false;
    x += 1e-7; y -= 1e-7; // pixel centres on a boundary count the way the Python renderer counted them
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i], [xj, yj] = p[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }));
}
const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [N - x, y]);
const or = (...ms: Mask[]) => { const o = new Uint8Array(N * N); for (const m of ms) for (let i = 0; i < o.length; i++) o[i] |= m[i]; return o; };
const and = (...ms: Mask[]) => { const o = ms[0].slice(); for (const m of ms.slice(1)) for (let i = 0; i < o.length; i++) o[i] &= m[i]; return o; };
const not = (m: Mask) => { const o = new Uint8Array(N * N); for (let i = 0; i < o.length; i++) o[i] = m[i] ? 0 : 1; return o; };
const empty = () => new Uint8Array(N * N);
const _dil = new WeakMap<Mask, Mask>();
function dil(m: Mask, k = 1): Mask {
  if (k === 1 && _dil.has(m)) return _dil.get(m)!;
  const res = dilRaw(m, k);
  if (k === 1) _dil.set(m, res);
  return res;
}
function dilRaw(m: Mask, k: number): Mask {
  let o = m.slice();
  for (let s = 0; s < k; s++) {
    const n = o.slice();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!o[y * N + x]) continue;
      if (y + 1 < N) n[(y + 1) * N + x] = 1;
      if (y > 0) n[(y - 1) * N + x] = 1;
      if (x + 1 < N) n[y * N + x + 1] = 1;
      if (x > 0) n[y * N + x - 1] = 1;
    }
    o = n;
  }
  return o;
}
/** A pixel of the mask with any of its 4 neighbours outside it (wrapping round the edges, like numpy's roll). */
const _edge = new WeakMap<Mask, Mask>();
function edge(m: Mask): Mask {
  const hit = _edge.get(m); if (hit) return hit;
  const o = new Uint8Array(N * N);
  _edge.set(m, o);
  const at = (x: number, y: number) => m[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    if (m[y * N + x] && !(at(x, y - 1) && at(x, y + 1) && at(x - 1, y) && at(x + 1, y))) o[y * N + x] = 1;
  return o;
}
function linePx(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let k = 0; k + 1 < pts.length; k++) {
    let x0 = pyRound(pts[k][0]), y0 = pyRound(pts[k][1]);
    const x1 = pyRound(pts[k + 1][0]), y1 = pyRound(pts[k + 1][1]);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      out.push([x0, y0]);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  return out;
}
const range = (a: number, b: number, s = 1) => { const o: number[] = []; for (let i = a; s > 0 ? i < b : i > b; i += s) o.push(i); return o; };

type Pal = Record<string, [string, number?]>;
class Canvas {
  a = new Float64Array(N * N * 3);
  constructor(bg: string) { const c = rgb(bg); for (let i = 0; i < N * N; i++) { this.a[i * 3] = c[0]; this.a[i * 3 + 1] = c[1]; this.a[i * 3 + 2] = c[2]; } }
  blend(i: number, c: number[], al: number) { for (let k = 0; k < 3; k++) this.a[i * 3 + k] = this.a[i * 3 + k] * (1 - al) + c[k] * al; }
  put(m: Mask, col: string, al = 1) { const c = rgb(col); for (let i = 0; i < N * N; i++) if (m[i]) this.blend(i, c, al); }
  px(x: number, y: number, col: string, al = 1) { if (x >= 0 && x < N && y >= 0 && y < N) this.blend(y * N + x, rgb(col), al); }
  pts(P: Pt[], col: string, al = 1, within?: Mask) {
    for (const [x, y] of P) if (!within || (x >= 0 && x < N && y >= 0 && y < N && within[y * N + x])) this.px(x, y, col, al);
  }
  tpl(x0: number, y0: number, rs: string[], pal: Pal, flip = false) {
    rs.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) this.px(x0 + (flip ? r.length - 1 - i : i), y0 + j, c[0], c[1] ?? 1); } });
  }
  copy() { return this.a.slice(); }
  restore(from: Float64Array, m: Mask) { for (let i = 0; i < N * N; i++) if (m[i]) for (let k = 0; k < 3; k++) this.a[i * 3 + k] = from[i * 3 + k]; }
}

// ---------------------------------------------------------------- skin, eyes, lips
export const SKIN: Record<string, [string, string, string, string]> = {
  porcelain: ["#FFE2D4", "#F4C7B7", "#C99D92", "#EBB5A8"],
  peach: ["#FAD3BD", "#EEB9A1", "#BF8B76", "#E2A590"],
  honey: ["#EDBE98", "#DCA27C", "#A9714F", "#D08B6B"],
  tan: ["#DDA67F", "#C98E67", "#976245", "#C47E5E"],
  brown: ["#B47C58", "#9C6545", "#6C4029", "#95583D"],
  deep: ["#8F5A3E", "#784830", "#4E2C1B", "#744029"],
};
export const EYES: Record<string, [string, string, string]> = {
  grey: ["#2A2631", "#4F4164", "#DCD8EE"], brown: ["#3E261C", "#6E4430", "#EEE4DD"], hazel: ["#4A4122", "#7D7438", "#ECE8D6"],
  blue: ["#263552", "#48649A", "#DCE6F6"], green: ["#2F4A2E", "#557D47", "#E3EEDB"],
};
export const LIPS: Record<string, [string, string, string, string, string]> = {
  pink: ["#E7A4A0", "#C9808F", "#9C6478", "#EFAFA9", "#FBDCD0"], rose: ["#D98C8F", "#B96A7C", "#8D4E64", "#E39B9C", "#F6CFC8"],
  berry: ["#B86B74", "#9B5163", "#763B4E", "#C9838A", "#EBB6B3"], nude: ["#D49C8A", "#B57A6D", "#8E5A50", "#DDA896", "#F3D2C4"],
};
/** Default colour of each top (the colour picker swaps it). */
export const TOP_BASE: Record<string, string> = {
  denim: "#DCE6F4", overall: "#9EC3E6", collar: "#2E3447", cardigan: "#7C503A", tube: "#F9D2DE", hoodie: "#C7B8E8", sweater: "#F7D6E2", kurta: "#A9D6C8",
  blazer: "#2E3F5C", abaya: "#2B2630", tee: "#FFFFFF", puffer: "#F2B8C6", turtleneck: "#F4E3D2", shirt: "#D3E7FB",
  pinafore: "#F2B8C6", varsity: "#2E3F7F", floral: "#FFD3E0", kimono: "#C8B6E8", sailor: "#2E3F7F", jersey: "#D9463E",
};

const FACE_HW = [7, 9, 10.5, 11.5, 12, 12.4, ...Array(16).fill(12.5), 12, 11.5, 11, 10, 9, 8, 7, 5.5];
const FACE_TOP = 21;
let _face: Mask | null = null;
function FACE() {
  if (_face) return _face;
  const m = empty();
  FACE_HW.forEach((w, j) => { for (let x = pyRound(CX - w); x < pyRound(CX + w); x++) m[(FACE_TOP + j) * N + x] = 1; });
  return (_face = m);
}
let _body: Mask | null = null;
const BODY = () => _body ?? (_body = poly([[32, 53.6], [43, 53.6], [46.5, 55.3], [52, 56.6], [55.6, 58.4], [57.2, 61.5], [57.7, 66], [57.9, 75], [17.1, 75], [17.3, 66], [17.8, 61.5], [19.4, 58.4], [23, 56.6], [28.5, 55.3]]));

// ---------------------------------------------------------------- hair
function sideCurve(topY: number, botY: number, xTop: number, xBot: number, flare = 1.6, wave = 0, phase = 0): Pt[] {
  const pts: Pt[] = [];
  for (let y = topY; y <= botY + 0.01; y += 1) {
    const t = (y - topY) / Math.max(1, botY - topY);
    const w = wave * Math.sin((y - topY) / 3.1 + phase) * Math.min(1, t * 2.5);
    pts.push([xTop + (xBot - xTop) * t ** flare - w, y]);
  }
  return pts;
}
function tips(yEnd: number, x0: number, x1: number, n: number, depth = 3): Pt[] {
  const out: Pt[] = [], w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    out.push([a + w * 0.15, yEnd - depth * (i % 2 ? 0.35 : 0.55)], [a + w * 0.55, yEnd + (i % 2 ? 0.5 : 0)], [a + w, yEnd - depth * 0.4]);
  }
  return out;
}
const _hb: Record<string, Mask> = {};
function hairBack(style: string): Mask {
  if (_hb[style]) return _hb[style];
  const dome = ell(CX, 31, 17.2, 18.5);
  let m: Mask;
  if (style === "long" || style === "wavy") {
    const wave = style === "wavy" ? 1.7 : 0, bot = style === "wavy" ? 71 : 69;
    const outer = sideCurve(30, bot, wave ? 20.0 : 20.3, wave ? 15.0 : 16.2, 1.4, wave);
    const inner: Pt[] = [[29.6, bot - 1], [30.2, 60], [31.2, 54], [30.5, 48], [28, 42], [26, 34], [25.5, 30]];
    const L = [...outer, ...tips(bot, wave ? 15.0 - 1.3 : 16.2, 30.2, 4).reverse(), ...inner];
    m = or(dome, poly(L), poly(mirror(L)));
  } else if (style === "short") {
    const L: Pt[] = [...sideCurve(30, 51, 20.6, 20.9, 1.2), [21.6, 52.6], [24, 53.2], [26.5, 52.4], [28.6, 53], [30, 51.4], [29.5, 48], [27, 40], [26, 31]];
    m = or(dome, poly(L), poly(mirror(L)));
  } else if (style === "bun") {
    const L: Pt[] = [[20.4, 29], [20.6, 35], [22.4, 38.5], [25.4, 37], [25.4, 30]];
    const W: Pt[] = [[23.2, 33], [24.6, 33], [24.4, 38], [23.6, 42], [24.2, 46], [23.2, 48.5], [22.8, 45], [22.2, 41], [22.6, 37]];
    m = or(dome, poly(L), poly(mirror(L)), poly(W), poly(mirror(W)), ell(CX, 10.5, 7.2, 6));
  } else if (style === "pigtails") {
    const L: Pt[] = [...sideCurve(30, 44, 20.5, 21.0, 1.2), [25, 44], [25.5, 31]];
    m = or(dome, poly(L), poly(mirror(L)));
  } else if (style === "ponytail" || style === "spacebuns" || style === "braids") {
    const L: Pt[] = [[20.4, 29], [20.6, 35], [22.4, 38.5], [25.4, 37], [25.4, 30]];
    const W: Pt[] = [[23.2, 33], [24.6, 33], [24.4, 38], [23.6, 42], [24.2, 46], [23.2, 48.5], [22.8, 45], [22.2, 41], [22.6, 37]];
    m = or(dome, poly(L), poly(mirror(L)), poly(W), poly(mirror(W)));
    if (style === "ponytail") m = or(m, ell(57, 47, 5, 14), ell(54.5, 33, 4, 4.5));
    if (style === "spacebuns") m = or(m, ell(24, 13.5, 6, 5.5), ell(51, 13.5, 6, 5.5));
    if (style === "braids") for (const sx of [0, 1]) for (let k = 0; k < 8; k++) {
      const cx0 = 21.5 + (k % 2 ? 0.7 : -0.3), cy0 = 39 + k * 3.6;
      m = or(m, ell(sx ? N - cx0 : cx0, cy0, 3.1, 2.4));
    }
  } else if (style === "curly") {
    m = or(ell(CX, 30, 19.8, 20), ell(19.5, 42, 5.5, 8), ell(18.5, 52, 5, 6.5), ell(22, 58.5, 4.2, 3.6), ell(N - 19.5, 42, 5.5, 8), ell(N - 18.5, 52, 5, 6.5), ell(N - 22, 58.5, 4.2, 3.6));
  } else if (style === "afropuffs") {
    m = or(dome, ell(19.5, 16.5, 8, 7.5), ell(55.5, 16.5, 8, 7.5));
  } else if (style === "halfup") {
    m = or(hairBack("long"), ell(CX, 12, 4.6, 3.8));
  } else m = empty();
  return (_hb[style] = m);
}
function fringe(kind: string): { clumps: Pt[][]; strands: Pt[][]; part: Pt[] | null } {
  if (kind === "curtain") {
    const L: Pt[][] = [[[22.5, 20], [33, 17.5], [36.5, 19], [33.5, 23], [30, 27], [27.5, 31], [26, 35], [24.5, 30], [23.5, 26]],
      [[33, 18], [37.5, 17.5], [37.5, 21.5], [35, 24.5], [33, 26.5], [31.6, 28]]];
    const s1: Pt[] = [[31, 19], [28.5, 23], [26.5, 28]], s2: Pt[] = [[35, 19.5], [33, 23]];
    return { clumps: [...L, ...L.map(mirror)], strands: [s1, s2, mirror(s1), mirror(s2)], part: [[37, 14], [37, 20]] };
  }
  if (kind === "side") {
    return {
      clumps: [[[22.5, 20], [31, 17], [32.6, 18.5], [30, 22], [27.5, 26], [25.5, 30], [24.6, 26]],
        [[30.5, 18], [40, 16.5], [48, 18.5], [52, 22], [53, 30], [51, 34.5], [49.5, 31], [46.5, 28.5], [43, 27.5], [41, 29.5], [39, 27], [36, 25.5], [33.5, 24], [32, 22]],
        [[44, 24], [50, 25.5], [51.2, 30], [49.8, 33], [47.5, 29.5]]],
      strands: [[[34, 19.5], [38.5, 22], [42.5, 25.5]], [[39, 18.5], [44, 21], [48, 25], [50, 29]], [[44.5, 19], [49.5, 22.5]], [[29, 19], [27, 22.5]]],
      part: [[31, 13], [31.5, 18]],
    };
  }
  if (kind === "blunt") {
    return {
      clumps: [[[22.5, 20], [30, 17], [45, 17], [52.5, 20], [53, 29.5], [50, 30], [47, 29], [44, 30], [41, 29], [38, 30.2], [35, 29], [32, 30], [29, 29], [26, 30], [23, 29.5]]],
      strands: [...[27.5, 33.5, 39.5, 45.5].map((x) => [[x, 21], [x - 0.3, 28]] as Pt[]), ...[30.5, 36.5, 42.5, 48.5].map((x) => [[x, 19], [x, 24]] as Pt[])],
      part: null,
    };
  }
  if (kind === "wispy") {
    const clumps: Pt[][] = [[[22.5, 20], [52.5, 20], [52.5, 25], [22.5, 25]]];
    for (const [x, ln, lean] of [[25.5, 30, -1.2], [29, 27.5, -0.6], [32.5, 29.5, -0.3], [36.5, 27, 0.2], [40, 29.5, 0.4], [43.5, 27.5, 0.7], [47.5, 30, 1.2]])
      clumps.push([[x - 1.9, 24], [x + 1.9, 24], [x + 0.6 + lean, ln - 1.5], [x + lean, ln]]);
    return { clumps, strands: [27.5, 31, 34.5, 38.5, 42, 45.5].map((x) => [[x, 21], [x, 24]] as Pt[]), part: [[37, 14], [37, 19]] };
  }
  if (kind === "none") {
    const P: Pt[] = [[22.5, 18], [52.5, 18], [52.5, 30], [50.2, 27], [48.4, 24], [45, 22.2], [41, 21.6], [37.5, 21.9], [34, 21.6], [30, 22.2], [26.6, 24], [24.8, 27], [22.5, 30]];
    const s: Pt[] = [[26, 25], [24.5, 29]];
    return { clumps: [P], strands: [s, mirror(s)], part: [[37, 13], [37, 21]] };
  }
  return { clumps: [], strands: [], part: null };
}

// ---------------------------------------------------------------- clothes
function drawClothes(c: Canvas, top: string, skin: string, color?: string) {
  const [s0, s1, s2] = SKIN[skin];
  const B = BODY();
  const yy = (f: (y: number) => boolean) => rows(f);
  const base = color || TOP_BASE[top];
  c.put(B, s0); c.put(and(edge(B), yy((y) => y < 74)), s2, 0.7);
  c.pts([[30, 57], [31, 57], [32, 58], [33, 58], [45, 57], [44, 57], [43, 58], [42, 58]], s1, 0.9);
  c.px(37, 59, s1, 0.35);
  if (top === "denim") {
    const t = tones(base), inner = tones("#F6BCD0");
    const jacket = and(B, not(poly([[32.5, 53.6], [42.5, 53.6], [41.8, 61], [40.5, 75], [34.5, 75], [33.2, 61]])));
    c.put(and(B, yy((y) => y >= 59.5)), inner.b);
    for (const y of range(61, 75, 2)) for (const x of range(33, 43, 2)) c.px(x + (Math.floor(y / 2) % 2), y, inner.l, 0.8);
    c.pts(range(34, 42).map((x) => [x, 59] as Pt), inner.d);
    c.put(jacket, t.b); c.put(edge(jacket), t.o);
    const colL: Pt[] = [[28.5, 55.4], [31.2, 51.8], [32.6, 52.2], [33.6, 56.5], [35, 63.5], [33.4, 62.5], [31.2, 59.5]];
    const cm = or(poly(colL), poly(mirror(colL)));
    c.put(cm, t.l); c.put(edge(cm), t.d);
    c.pts([[29, 57], [30, 58], [46, 57], [45, 58]], t.m);
    for (const [x, y] of [[23, 66], [24, 67], [52, 66], [51, 67], [22, 71], [53, 71]]) c.px(x, y, t.d);
    c.pts([[24, 63], [24, 64], [51, 63], [51, 64]], t.m);
    c.px(36, 69, "#F4F6FB"); c.px(39, 69, "#F4F6FB");
  } else if (top === "overall") {
    const den = tones(base);
    c.put(and(B, yy((y) => y >= 59)), "#F7C8D6"); c.put(and(edge(B), yy((y) => y >= 59)), "#D594AE");
    c.pts(range(31, 45).map((x) => [x, 59] as Pt), "#D594AE");
    const bib = poly([[27, 66], [48, 66], [49, 75], [26, 75]]);
    const straps = and(or(rect(26, 55, 29.5, 75), rect(45.5, 55, 49, 75)), B);
    c.put(or(bib, straps), den.b); c.put(edge(or(bib, straps)), den.o);
    c.pts(range(28, 48).map((x) => [x, 67] as Pt), den.l);
    c.pts([[27, 66], [48, 66]], "#F6F6FA"); c.pts([[27, 67], [48, 67]], "#C9CCD9");
    c.tpl(34, 68, [".XX.XX.", "XXXXXXX", "XLXXXXX", ".XXXXX.", "..XXX..", "...X..."], { X: ["#F2709E"], L: ["#FFB3CB"] });
    c.pts(range(28, 48, 2).map((x) => [x, 74] as Pt), den.d, 0.6);
  } else if (top === "collar") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), t.o);
    const cm = poly([[30, 54.5], [37.5, 58], [45, 54.5], [49, 57.5], [47.5, 62.5], [41.5, 64], [37.5, 61.5], [33.5, 64], [27.5, 62.5], [26, 57.5]]);
    c.put(cm, "#F4F5FA"); c.put(edge(cm), "#A7ADC8");
    c.pts([[31, 61], [32, 62], [44, 61], [43, 62]], "#D6DAEA");
    c.pts([[37, 64], [38, 64]], "#E96B95"); c.pts([[37, 63], [38, 63], [37, 65], [38, 65]], "#B7455F");
    for (const y of [67, 70, 73]) c.pts([[37, y], [38, y]], "#E4E6F2");
    c.pts(range(22, 54).map((x) => [x, 74] as Pt), t.d, 0.5);
  } else if (top === "cardigan") {
    const t = tones(base), cami = tones("#F3E4D8");
    c.put(and(B, yy((y) => y >= 61)), cami.b); c.pts(range(33, 42).map((x) => [x, 61] as Pt), cami.d);
    const cg = and(B, not(poly([[31.5, 53.6], [43.5, 53.6], [41, 66], [38, 75], [37, 75], [34, 66]])));
    c.put(cg, t.b); c.put(edge(cg), t.o);
    for (const y of range(58, 75)) { c.px(pyRound(31 + (y - 57) * 0.38), y, t.m); c.px(pyRound(44 - (y - 57) * 0.38), y, t.m); }
    for (const x of range(18, 30, 3)) c.pts(range(66, 75, 2).map((v) => [x, v] as Pt), t.d, 0.5);
    for (const x of range(46, 58, 3)) c.pts(range(66, 75, 2).map((v) => [x, v] as Pt), t.d, 0.5);
    for (const y of [68, 72]) { c.px(y < 70 ? 34 : 35, y, "#EADBC8"); c.px(y < 70 ? 41 : 40, y, "#EADBC8"); }
  } else if (top === "tube") {
    const t = tones(base);
    const tube = and(B, yy((y) => y >= 64.5), cols((x) => x > 22.5 && x < 52.5));
    c.put(tube, t.b); c.put(edge(tube), t.d);
    c.pts(range(23, 53).filter((x) => x % 2 === 0).map((x) => [x, 64] as Pt), "#FFFFFF");
    const sides: Pt[] = []; for (const y of range(66, 75)) for (const x of [22, 52]) sides.push([x, y]);
    c.pts(sides, s2, 0.35);
    for (const y of range(66, 75, 2)) c.pts([[36, y], [39, y]], "#FFFFFF");
    c.pts([[37, 67], [38, 67]], "#F4A3BE"); c.pts([[36, 66], [39, 66], [36, 68], [39, 68]], "#F4A3BE", 0.8);
    c.pts([...range(24, 33).map((x) => [x, 70] as Pt), ...range(43, 52).map((x) => [x, 70] as Pt)], t.m, 0.7);
  } else if (top === "hoodie") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), t.o);
    const hood = poly([[26.5, 55], [31, 53.2], [37.5, 57], [44, 53.2], [48.5, 55], [46, 59.5], [37.5, 62.5], [29, 59.5]]);
    c.put(hood, t.d); c.put(poly([[30, 55], [37.5, 59], [45, 55], [44, 57], [37.5, 60.5], [31, 57]]), t.m);
    c.pts([...range(62, 70).map((y) => [34, y] as Pt), ...range(62, 70).map((y) => [41, y] as Pt)], "#FFFFFF");
    c.pts([[34, 70], [41, 70]], t.o);
    const pocket = poly([[29, 70], [46, 70], [48, 75], [27, 75]]); c.put(edge(pocket), t.o, 0.6);
  } else if (top === "sweater") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), t.o);
    const rib = and(B, not(poly([[29, 52], [46, 52], [44, 57.5], [37.5, 59.5], [31, 57.5]])), ell(CX, 55.5, 9.5, 5.5));
    c.put(rib, t.m); c.pts(range(31, 45).filter((x) => x % 2).map((x) => [x, 59] as Pt), t.d, 0.6);
    for (const [x, y] of [[23, 65], [27, 70], [47, 66], [52, 71], [33, 72], [42, 69]]) c.tpl(x, y, [".X.", "XXX", ".X."], { X: ["#FFFFFF", 0.85] });
  } else if (top === "kurta") {
    const t = tones(base), gold = "#E7C26A";
    c.put(B, t.b); c.put(edge(B), t.o);
    const neck = poly([[32, 53.6], [43, 53.6], [41.5, 59], [37.5, 65], [33.5, 59]]);
    c.put(neck, s0); c.put(and(edge(neck), yy((y) => y > 55.5)), gold);
    for (const y of range(58, 65)) { c.px(33 + Math.floor((y - 58) / 2), y, gold); c.px(42 - Math.floor((y - 58) / 2), y, gold); }
    for (const [x, y] of [[36, 68], [39, 68], [37, 71], [38, 71], [36, 74], [39, 74]]) c.px(x, y, gold);
    for (const x of range(19, 57, 4)) c.px(x, 73, t.l);
  } else if (top === "blazer") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), t.o);
    c.put(and(B, poly([[32.5, 53.6], [42.5, 53.6], [41.5, 62], [37.5, 70], [33.5, 62]])), "#F6F7FB");
    const pt: Pt[] = [[32, 53.6], [37.5, 57.2], [34.2, 59.8]];
    c.put(or(poly(pt), poly(mirror(pt))), "#FFFFFF"); c.put(edge(or(poly(pt), poly(mirror(pt)))), "#C9CCD9");
    const tie = poly([[36.6, 57.5], [38.4, 57.5], [39.3, 65], [37.5, 68], [35.7, 65]]);
    c.put(tie, "#C9455E"); c.put(rect(36.5, 56.5, 38.5, 58.5), "#A8344A");
    c.pts([[36, 60], [37, 61], [38, 62], [36, 63], [37, 64], [38, 65]], "#F2C94C", 0.8);
    const lap: Pt[] = [[30, 55], [33, 55.4], [37, 66.5], [35.4, 67], [31.5, 60.5], [27.8, 57.6]];
    const lm = or(poly(lap), poly(mirror(lap))); c.put(lm, t.m); c.put(edge(lm), t.o);
    c.pts(range(45, 52).map((x) => [x, 69] as Pt), t.d); c.px(46, 62, "#F2C94C"); c.px(47, 62, "#F2C94C");
  } else if (top === "abaya") {
    const t = tones(base), gold = "#E7C26A";
    c.put(B, t.b); c.put(edge(B), t.o);
    c.pts([[31, 56], [32, 57], [34, 58], [36, 58.9], [37, 59], [38, 59], [39, 58.9], [41, 58], [43, 57], [44, 56]].map(([x, y]) => [Math.round(x), Math.round(y)] as Pt), gold);
    for (const x of [26, 49]) c.pts(range(62, 75).map((y) => [x, y] as Pt), t.d, 0.8);
    for (const x of [20, 55]) c.pts(range(63, 75).map((y) => [x, y] as Pt), t.m, 0.7);
    c.pts(range(60, 75).map((y) => [37, y] as Pt), t.d); c.pts(range(61, 75, 3).map((y) => [38, y] as Pt), gold);
  } else if (top === "tee") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), mix(t.o, t.b, 0.4));
    c.pts(range(31, 45).map((x) => [x, x < 34 || x > 41 ? 56 : 57] as Pt), mix(t.b, "#8E8E93", 0.35));
    for (const sx of [0, 1]) c.pts(linePx([[22, 58], [21, 69]]).map(([x, y]) => [sx ? N - 1 - x : x, y] as Pt), mix(t.b, "#8E8E93", 0.3));
    c.tpl(34, 62, ["....GG..", "...G.G..", "..G...G.", ".RR...RR", ".RWR.RWR", ".RRR.RRR", "..R...R."], { G: ["#5BA35B"], R: ["#E8507A"], W: ["#FFC2D1"] });
  } else if (top === "puffer") {
    const t = tones(base);
    c.put(B, t.b);
    for (const y of [60, 64, 68, 72]) { c.put(and(B, yy((v) => Math.abs(v - y - 0.5) < 0.6)), t.d, 0.7); c.put(and(B, yy((v) => Math.abs(v - y + 1.5) < 0.6)), t.l, 0.45); }
    c.put(edge(B), t.o);
    c.pts(range(58, 75).map((y) => [37, y] as Pt), t.o); c.px(38, 60, "#E4E6F2"); c.px(38, 61, "#B7BCCF");
  } else if (top === "turtleneck") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), t.o);
    for (const sx of [0, 1]) c.pts(linePx([[23, 59], [22, 70]]).map(([x, y]) => [sx ? N - 1 - x : x, y] as Pt), t.d, 0.5);
    c.pts(range(19, 57, 2).map((x) => [x, 73] as Pt), t.d, 0.5);
  } else if (top === "shirt") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), t.o);
    const col: Pt[] = [[30, 55.2], [33.2, 53.6], [37.5, 58.5], [35, 60.8]];
    const cm = or(poly(col), poly(mirror(col))); c.put(cm, t.l); c.put(edge(cm), t.d);
    c.pts(range(59, 75).map((y) => [37, y] as Pt), t.d);
    for (const y of [62, 66, 70, 74]) c.px(38, y, "#FFFFFF");
    c.put(edge(rect(24, 62, 31, 68)), t.d);
  } else if (top === "pinafore") {
    const t = tones(base);
    c.put(B, "#FFFFFF"); c.put(edge(B), "#B9BCC9");
    c.pts(range(31, 45).map((x) => [x, x < 34 || x > 41 ? 56 : 57] as Pt), "#D6D9E4");
    for (const sx of [0, 1]) { const sl = ell(sx ? N - 21 : 21, 60, 4.6, 3.6); c.put(and(sl, B), "#FFFFFF"); c.put(and(edge(sl), B), "#C9CCD9"); }
    const dress = and(or(poly([[28, 62], [47, 62], [48.5, 75], [26.5, 75]]), rect(28.5, 55, 31, 62), rect(44, 55, 46.5, 62)), B);
    c.put(dress, t.b); c.put(edge(dress), t.o);
    c.px(29, 62, "#F2C94C"); c.px(45, 62, "#F2C94C");
    c.tpl(34, 66, [".X.X.", "XXXXX", ".XXX.", "..X.."], { X: ["#FFFFFF", 0.9] });
  } else if (top === "varsity") {
    const t = tones(base), cream = "#F4E3D2";
    c.put(B, t.b);
    c.put(and(B, cols((x) => x < 24.5 || x > 50.5), yy((y) => y > 59)), cream);
    c.put(edge(B), t.o);
    c.put(and(B, poly([[32.5, 53.6], [42.5, 53.6], [37.5, 62]])), "#FFFFFF");
    c.pts([...linePx([[32, 54], [37, 62]]), ...linePx([[43, 54], [38, 62]])], cream);
    c.pts([...linePx([[31, 54], [36, 63]]), ...linePx([[44, 54], [39, 63]])], t.d);
    c.pts(range(18, 58).map((x) => [x, 73] as Pt), cream, 0.8);
    c.tpl(27, 62, ["XXX", "X..", "XXX", "..X", "XXX"], { X: [cream] });
  } else if (top === "floral") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), t.o);
    const nk = poly([[31, 53.6], [44, 53.6], [44, 58], [40.5, 60.5], [37.5, 59], [34.5, 60.5], [31, 58]]);
    c.put(nk, s0); c.put(and(edge(nk), yy((y) => y > 57)), t.d);
    c.pts([[30, 57], [31, 57], [45, 57], [44, 57]], s1, 0.9);
    let k = 0;
    for (let y = 62; y < 75; y += 5) for (let x = 20 + (k++ % 2) * 3; x < 56; x += 6)
      if (B[(y + 1) * N + x + 1] && !nk[(y + 1) * N + x + 1]) c.tpl(x, y, [".W.", "WYW", ".W."], { W: ["#FFFFFF", 0.95], Y: ["#F2C94C"] });
  } else if (top === "kimono") {
    const t = tones(base), trim = "#F2C94C";
    c.put(and(B, yy((y) => y >= 59)), "#FFFFFF"); c.pts(range(33, 42).map((x) => [x, 59] as Pt), "#D6D9E4");
    const open: Pt[] = [[31, 53.6], [44, 53.6], [42, 75], [33, 75]];
    const km = and(B, not(poly(open)));
    c.put(km, t.b); c.put(edge(km), t.o);
    for (const off of [0, 1]) c.pts([...linePx([[31 - off, 54], [33 - off, 75]]), ...linePx([[44 + off, 54], [42 + off, 75]])], off ? t.d : trim);
    for (const [x, y] of [[22, 63], [27, 69], [48, 64], [53, 70], [21, 71], [51, 60]]) c.tpl(x, y, [".P.", "PWP", ".P."], { P: [t.l], W: ["#FFFFFF"] });
  } else if (top === "sailor") {
    const t = tones(base);
    c.put(B, "#FFFFFF"); c.put(edge(B), "#B9BCC9");
    const col = poly([[28, 55.6], [47, 55.6], [50.5, 60], [46, 63.2], [37.5, 66], [29, 63.2], [24.5, 60]]);
    c.put(col, t.b); c.put(edge(col), t.o);
    c.put(and(col, poly([[32.5, 53.6], [42.5, 53.6], [37.5, 63.5]])), "#FFFFFF");
    c.pts(linePx([[27, 59], [30, 62], [37.5, 64.6], [45, 62], [48, 59]]), "#FFFFFF");
    c.tpl(35, 63, ["RR.RR", "RRRRR", ".RRR.", ".R.R."], { R: ["#D9463E"] });
  } else if (top === "jersey") {
    const t = tones(base);
    c.put(B, t.b); c.put(edge(B), t.o);
    const v = poly([[32.5, 53.6], [42.5, 53.6], [37.5, 60.5]]);
    c.put(v, s0); c.put(and(edge(dil(v)), not(v), B), "#FFFFFF");
    c.pts([...range(17, 23).map((x) => [x, 66] as Pt), ...range(53, 59).map((x) => [x, 66] as Pt)], "#FFFFFF", 1, and(B, not(edge(B))));
    const digit: Record<string, string[]> = { "2": [".XX.", "X..X", "...X", "..X.", ".X..", "XXXX"], "6": [".XX.", "X...", "XXX.", "X..X", "X..X", ".XX."] };
    c.tpl(33, 63, digit["2"], { X: ["#FFFFFF"] }); c.tpl(38, 63, digit["6"], { X: ["#FFFFFF"] });
  }
}

/** Parts of a top that sit over the neck (drawn after it). */
function drawOverNeck(c: Canvas, top: string, color?: string) {
  const base = color || TOP_BASE[top];
  if (top === "turtleneck") {
    const t = tones(base);
    const col = poly([[31, 50.2], [44, 50.2], [44.6, 56.8], [30.4, 56.8]]);
    c.put(col, t.b); c.put(rect(31, 50, 44, 51.5), t.m);
    for (let x = 32; x < 44; x += 2) c.pts(range(52, 57).map((y) => [x, y] as Pt), t.d, 0.45);
    c.put(edge(col), t.o);
  }
  if (top === "puffer") {
    const t = tones(base);
    const L: Pt[] = [[30.2, 52.6], [34, 52], [34.2, 57.4], [29.6, 57.8]];
    const m = or(poly(L), poly(mirror(L)));
    c.put(m, t.m); c.put(edge(m), t.o);
  }
}

// ---------------------------------------------------------------- the avatar
export interface RenderArgs {
  skin: string; hair: string; style: string; bangs: string; eyes: string; lips: string;
  top: string; topColor?: string; hat: string | null; acc: string[]; bg: string; bgfx: string | null;
  freckles: boolean; mole: boolean; hijab: string | null; tucked: boolean;
  eyeStyle?: string; mouth?: string;
}

/** Draws the avatar and returns 75 x 75 RGBA pixels. */
export function renderAvatar(o: RenderArgs): Uint8ClampedArray {
  const { skin, hair, style, bangs, eyes, lips, top, hat, bg, bgfx, freckles, mole, hijab, tucked } = o;
  const acc = new Set(o.acc);
  const [s0, s1, s2, s3] = SKIN[skin];
  const H = tones(hair);
  const c = new Canvas(bg);
  const F = FACE(), B = BODY();
  const yy = rows, xx = cols;

  // ---- background
  if (bgfx === "heartburst") {
    [52, 42, 32].forEach((r, k) => {
      const m = poly([[CX, 36 + r * 0.95], [CX - r, 36 - r * 0.15], [CX - r * 0.62, 36 - r * 0.78], [CX, 36 - r * 0.36], [CX + r * 0.62, 36 - r * 0.78], [CX + r, 36 - r * 0.15]]);
      c.put(m, "#FFFFFF", 0.09 + 0.05 * k);
    });
  }
  if (bgfx === "hearts" || bgfx === "heartburst") {
    const heart = [".XX.XX.", "X..X..X", "X.....X", ".X...X.", "..X.X..", "...X..."];
    for (const [x, y] of [[5, 6], [60, 9], [4, 36], [64, 31], [61, 56], [6, 58], [26, 3], [47, 66]]) c.tpl(x, y, heart, { X: ["#FFFFFF", 0.8] });
    for (const [x, y] of [[17, 14], [53, 20], [67, 46], [11, 25], [24, 66], [45, 4], [69, 68]])
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) c.px(x + dx, y + dy, "#FFFFFF", 0.9);
  }
  if (bgfx === "sparkle") {
    for (const [x, y, r] of [[9, 10, 3], [63, 14, 2], [66, 50, 3], [8, 52, 2], [52, 4, 2], [20, 68, 2]]) {
      for (let d = -r; d <= r; d++) { c.px(x + d, y, "#FFFFFF", 0.85); c.px(x, y + d, "#FFFFFF", 0.85); }
      c.px(x + 1, y + 1, "#FFFFFF", 0.5); c.px(x - 1, y - 1, "#FFFFFF", 0.5); c.px(x + 1, y - 1, "#FFFFFF", 0.5); c.px(x - 1, y + 1, "#FFFFFF", 0.5);
    }
  }

  if (bgfx === "checks") c.put(mk((x, y) => (Math.floor(x / 6) + Math.floor(y / 6)) % 2 === 0), "#FFFFFF", 0.32);
  if (bgfx === "dots") for (let y = 3; y < N; y += 8) for (let x = (y / 8) % 2 < 1 ? 3 : 7; x < N; x += 8) c.put(ell(x + 0.5, y + 0.5, 1.6, 1.6), "#FFFFFF", 0.7);
  if (bgfx === "stars") {
    const star = ["..X..", ".XXX.", "XXXXX", ".XXX.", ".X.X."];
    for (const [x, y] of [[5, 6], [62, 8], [4, 38], [66, 32], [60, 60], [8, 62], [30, 2], [46, 66]]) c.tpl(x, y, star, { X: ["#FFFFFF", 0.85] });
  }
  if (bgfx === "clouds") for (const [x, y, s] of [[12, 12, 1], [60, 20, 0.8], [8, 50, 0.9], [63, 58, 1]]) {
    c.put(or(ell(x, y, 6 * s, 3.2 * s), ell(x - 3.5 * s, y + 1, 3.5 * s, 2.4 * s), ell(x + 4 * s, y + 0.8, 3.8 * s, 2.6 * s), ell(x + 0.5, y - 2 * s, 3.4 * s, 2.8 * s)), "#FFFFFF", 0.85);
  }

  const drawBackHair = () => {
    if (hijab) {
      const HJ = tones(hijab);
      const back = or(ell(CX, 34, 19.5, 21), poly([[18.5, 36], [56.5, 36], [60.5, 62], [57, 66.5], [18, 66.5], [14.5, 62]]));
      c.put(back, HJ.b); c.put(edge(back), HJ.o);
      for (const p of [[[20, 44], [19, 54], [17.5, 62]], [[55, 44], [56, 54], [57.5, 62]], [[23, 58], [30, 64]], [[52, 58], [45, 64]]] as Pt[][])
        c.pts(linePx(p), HJ.d, 1, back);
      return;
    }
    const hb = hairBack(style);
    c.put(hb, H.b);
    for (const side of [1, -1]) {
      const X = (x: number) => (side === 1 ? x : N - 1 - x);
      const paths: [Pt[], keyof Tones, number][] = [
        [[[21.5, 34], [20.6, 44], [19.5, 54], [18.6, 62], [18.2, 66]], "m", 1],
        [[[24, 36], [23.4, 46], [22.6, 56], [22.2, 64]], "d", 0.9],
        [[[27, 44], [26.8, 52], [26.3, 60], [26.6, 66]], "d", 0.8],
        [[[22.5, 38], [22, 43]], "l", 0.8], [[[25.4, 47], [25.2, 51]], "m", 1],
      ];
      for (const [p, col, al] of paths) c.pts(linePx(p).map(([x, y]) => [X(x), y] as Pt), H[col], al, hb);
    }
    const shine = and(ell(CX, 31, 15.6, 16.6), not(ell(CX, 32.4, 14.3, 14.9)), yy((y) => y < 20), xx((x) => Math.abs(x - CX) > 2));
    c.put(and(shine, hb), H.m); c.put(and(shine, hb, xx((x) => Math.abs(x - CX) < 8 && Math.abs(x - CX) > 3)), H.l, 0.8);
    c.put(edge(hb), H.o);
    if (style === "bun") {
      const bun = ell(CX, 10.5, 7.2, 6);
      for (const p of [[[32, 9], [36, 6.5], [40, 7]], [[34, 13], [38, 11], [42, 12]]] as Pt[][]) c.pts(linePx(p), H.d, 1, bun);
      c.pts(linePx([[33, 8], [35, 6]]), H.l, 1, bun); c.put(edge(bun), H.o);
      c.pts(range(31, 45).map((x) => [x, 16] as Pt), H.d);
    }
    const texture = (m: Mask) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (m[y * N + x]) { if ((x * 7 + y * 13) % 11 === 0) c.px(x, y, H.d); else if ((x * 5 + y * 3) % 13 === 0) c.px(x, y, H.l, 0.8); } };
    if (style === "curly" || style === "afropuffs") { texture(hb); c.put(edge(hb), H.o); }
    if (style === "ponytail") {
      const tail = or(ell(57, 47, 5, 14), ell(54.5, 33, 4, 4.5));
      c.pts(range(36, 60).map((y) => [56, y] as Pt), H.m, 1, tail); c.pts(range(38, 60).map((y) => [59, y] as Pt), H.d, 1, tail);
      const tie = ell(54.5, 30.5, 2.4, 1.6); c.put(tie, "#F29AB9"); c.put(edge(tie), "#C8668A");
    }
    if (style === "spacebuns" || style === "halfup") {
      const buns = style === "halfup" ? [ell(CX, 12, 4.6, 3.8)] : [ell(24, 13.5, 6, 5.5), ell(51, 13.5, 6, 5.5)];
      for (const bn of buns) { c.put(bn, H.b); c.put(and(bn, yy((y) => y < 11)), H.m); c.put(edge(bn), H.o); }
    }
    if (style === "braids") for (const sx of [0, 1]) {
      for (let k = 0; k < 8; k++) {
        const cx0 = 21.5 + (k % 2 ? 0.7 : -0.3), cy0 = 39 + k * 3.6, e = ell(sx ? N - cx0 : cx0, cy0, 3.1, 2.4);
        c.put(e, H.b); c.put(and(e, yy((y) => y < cy0 - 0.6)), H.m); c.put(edge(e), H.o);
      }
      const tie = ell(sx ? N - 21.7 : 21.7, 67.2, 2.2, 1.3); c.put(tie, "#F29AB9"); c.put(edge(tie), "#C8668A");
      c.put(ell(sx ? N - 21.7 : 21.7, 70, 2, 2), H.d);
    }
    if (style === "pigtails") {
      for (const sx of [1, -1]) {
        const cx0 = sx === 1 ? 17.5 : N - 17.5;
        const tail = or(ell(cx0, 48, 5.5, 13), ell(cx0 + 1.5 * sx, 38, 4, 5));
        c.put(tail, H.b);
        c.pts(range(38, 58).map((y) => [Math.trunc(cx0 - 1), y] as Pt), H.m, 1, tail);
        c.pts(range(40, 58).map((y) => [Math.trunc(cx0 + 2), y] as Pt), H.d, 1, tail);
        c.put(edge(tail), H.o);
        const tie = ell(cx0 + 2 * sx, 33.5, 2.6, 1.8); c.put(tie, "#F29AB9"); c.put(edge(tie), "#C8668A");
      }
    }
  };
  if (tucked && !hijab) {
    const bgLayer = c.copy(); drawBackHair(); const hairLayer = c.copy(); drawClothes(c, top, skin, o.topColor);
    c.restore(bgLayer, and(not(B), yy((y) => y >= 60)));
    const hb = hairBack(style);
    c.restore(hairLayer, or(and(hb, yy((y) => y < 58.5), not(B)), and(hb, yy((y) => y < 57.5))));
  } else {
    drawClothes(c, top, skin, o.topColor); drawBackHair();
  }

  if (acc.has("bag")) {
    const strap = and(or(...[0, 1].map((k) => mk((x, y) => Math.abs((y - 55) - (x - 26 - k) * 0.95) < 0.8))), B, yy((y) => y > 55));
    c.put(strap, "#8C5A3C"); c.put(and(strap, yy((y) => y < 62)), "#A8714E");
    c.tpl(33, 61, ["GGG", "G.G", "GGG"], { G: ["#E7C26A"] });
  }
  // ---- neck
  let neck = poly([[32, 48], [43, 48], [43, 54], [44.4, 56.6], [30.6, 56.6], [32, 54]]);
  if (top === "collar" || top === "hoodie" || top === "sailor") neck = and(neck, yy((y) => y < 56));
  const shade = mix(s1, s3, 0.6);
  c.put(neck, shade);
  c.put(and(neck, yy((y) => y >= 55.5)), mix(shade, s0, 0.55));
  for (const y of range(49, 55)) { c.px(31, y, s2, 0.8); c.px(43, y, s2, 0.8); }
  drawOverNeck(c, top, o.topColor);
  if (acc.has("choker")) { c.pts(range(32, 43).map((x) => [x, 53] as Pt), "#5E4A48"); c.px(37, 54, "#E8C66A"); c.px(38, 54, "#E8C66A"); }
  if (acc.has("necklace")) {
    c.pts([[31, 55], [32, 56], [33, 57], [34, 57], [35, 58], [36, 58], [37, 58], [38, 58], [39, 58], [40, 57], [41, 57], [42, 56], [43, 55]], "#E8C66A", 0.9);
    c.tpl(36, 59, ["X.X", "XXX", ".X."], { X: ["#F2709E"] });
  }
  // ---- ears and earrings
  for (const ex of [22.6, 52.4]) { const e = ell(ex, 39.8, 1.9, 2.8); c.put(e, s1); c.put(edge(e), s2, 0.8); }
  const ears: Record<string, string[]> = { pearls: [".W", ".G"], hoops: ["G.G", "G.G", ".G."], drops: [".W.", ".L.", ".L.", ".W."], berries: ["GGG", "RRR", "RLR", ".R."], stars: [".Y.", "YYY", ".Y."] };
  for (const [k, rs] of Object.entries(ears)) {
    if (!acc.has(k)) continue;
    const pal: Pal = { W: ["#FFFFFF"], G: [k === "berries" ? "#5BA35B" : "#E8C66A"], L: [k === "berries" ? "#FFB3C8" : "#B7C3DD"], R: ["#E8507A"], Y: ["#F6D36B"] };
    c.tpl(21, 43, rs, pal); c.tpl(rs[0].length === 3 ? 51 : 52, 43, rs, pal);
  }
  // ---- face
  c.put(F, s0);
  c.put(and(dil(F), not(F), yy((y) => y > FACE_TOP + 13)), mix(s2, "#5A3A34", 0.25));
  c.put(and(F, xx((x) => x > CX + 9.5), yy((y) => y > FACE_TOP + 12)), s1, 0.45);
  // ---- brows, eyes
  const [ir, ip, sc] = EYES[eyes];
  const pal: Pal = {
    K: ["#141018"], k: ["#2E2836"], g: [mix(s2, "#141018", 0.4)], t: [s2], S: [sc], I: [ir], P: [ip], W: ["#FFFFFF"], w: ["#FFFFFF", 0.45],
    L: [s1, 0.7], b: [mix(hair, s0, 0.55)], B: [mix(hair, s0, 0.3)], T: [mix(s1, s2, 0.3)],
  };
  const brow = ["..bbbbb..", ".bBBBBBb."];
  const EYE: Record<string, string[]> = {
    round: ["..TTTTT..", ".KKKKKKt.", "KKKKKKKKg", "KSSIIIWIt", "KSSIIIIIK", ".SwPPPPP.", "..LLLLLL."],
    sleepy: ["..TTTTT..", ".........", ".KKKKKKt.", "KKKKKKKKg", "KSSIIIWIK", ".SwPPPPP.", "..LLLLLL."],
    sparkle: ["..TTTTT..", ".KKKKKKt.", "KKKKKKKKg", "KSWIIIWIt", "KSSIWIIIK", ".SwPPPWP.", "..LLLLLL."],
  };
  const closed = [".........", ".........", ".........", "KK.....Kg", ".KKKKKKK.", "..LLLLL..", "........."];
  const es = o.eyeStyle && (EYE[o.eyeStyle] || o.eyeStyle === "wink") ? o.eyeStyle : "round";
  for (const [x0, fl] of [[25, false], [41, true]] as [number, boolean][]) {
    c.tpl(x0, 30, brow, pal, fl);
    c.tpl(x0, 33, es === "wink" ? (fl ? closed : EYE.round) : EYE[es], pal, fl);
  }
  if (es === "sparkle") { c.tpl(22, 31, [".W.", "WWW", ".W."], { W: ["#FFFFFF", 0.9] }); }
  // ---- blush, freckles, nose
  const light = skin === "porcelain" || skin === "peach" || skin === "honey";
  for (const bx of [27.5, 47.5]) { c.put(ell(bx, 40.5, 3.8, 2.2), "#F6A3B8", light ? 0.55 : 0.38); c.put(ell(bx, 40.5, 2.2, 1.3), "#F6A3B8", 0.3); }
  c.put(rect(31, 40, 44, 42), "#FBC0C4", light ? 0.3 : 0.1);
  if (freckles) c.pts([[28, 39], [30, 40], [32, 39], [33, 41], [34, 39], [35, 41], [36, 39], [39, 39], [40, 41], [41, 39], [42, 41], [43, 39], [45, 40], [47, 39], [29, 42], [46, 42]], s2, 0.55);
  c.px(37, 40, mix(s0, "#FFFFFF", 0.5)); c.px(37, 41, mix(s0, "#FFFFFF", 0.3));
  c.pts([[36, 43], [37, 43], [38, 43]], mix(s3, "#F08C9C", 0.5)); c.px(38, 41, s1, 0.45); c.px(38, 42, s1, 0.4);
  // ---- lips
  const [la, lm, ld, le, lw] = LIPS[lips];
  const mouth = o.mouth === "smile" || o.mouth === "laugh" ? o.mouth : "pout";
  if (mouth === "pout") c.tpl(34, 45, ["..aaaa..", ".aMddMa.", ".eeeWee.", "..eeee.."], { a: [la], M: [lm], d: [ld], e: [le], W: [lw] });
  if (mouth === "smile") c.tpl(34, 45, ["a......a", ".dMMMMd.", "..eeee..", "...WW..."], { a: [lm, 0.8], M: [lm], d: [ld], e: [le], W: [lw, 0.8] });
  if (mouth === "laugh") c.tpl(34, 45, [".aaaaaa.", "dWWWWWWd", ".dRRRRd.", "..dddd.."], { a: [la], d: [ld], W: ["#FFFFFF"], R: ["#E8808F"] });
  if (acc.has("stickers")) for (const x0 of [26, 46]) c.tpl(x0, 42, ["P.P", "PPP", ".P."], { P: ["#F0709E"] });
  if (acc.has("rosy")) c.put(ell(37.5, 42, 1.8, 1.3), "#F08C9C", 0.55);
  if (acc.has("bandaid")) c.tpl(44, 39, ["TTTTTT", "TdTTdT", "TTTTTT"], { T: ["#F1D3B3"], d: ["#CFA987"] });
  if (acc.has("tooth") && mouth === "pout") { c.px(37, 47, "#FFFFFF"); c.px(36, 47, "#FFFFFF", 0.6); }
  if (mole) c.px(42, 46, mix(s2, "#3A2520", 0.4));
  // ---- front hair / hijab front
  if (hijab) {
    const HJ = tones(hijab);
    const frame = poly([[20.5, 46], [20.8, 30], [25, 20.5], [31, 16.5], [37.5, 15.5], [44, 16.5], [50, 20.5], [54.2, 30], [54.5, 46], [51.5, 39], [50.5, 30], [46.5, 24.5], [37.5, 22], [28.5, 24.5], [24.5, 30], [23.5, 39]]);
    const chin = poly([[22, 44], [25.5, 48.5], [30, 52.5], [37.5, 55], [45, 52.5], [49.5, 48.5], [53, 44], [57, 52], [55, 60], [46, 64], [37.5, 65.5], [29, 64], [20, 60], [18, 52]]);
    const under = poly([[24, 24], [30, 20.6], [37.5, 19.6], [45, 20.6], [51, 24], [50.5, 25.5], [45, 22.6], [37.5, 21.6], [30, 22.6], [24.5, 25.5]]);
    const fc = or(frame, chin);
    c.put(fc, HJ.b);
    if (acc.has("underscarf")) c.put(and(under, F), mix(hijab, "#FFFFFF", 0.55));
    for (const p of [[[24, 46], [30, 51.5], [37.5, 53.6], [45, 51.5], [51, 46]], [[21, 54], [29, 59.5], [37.5, 61], [46, 59.5], [54, 54]], [[26, 61], [32, 63.5]], [[49, 61], [43, 63.5]]] as Pt[][])
      c.pts(linePx(p), HJ.d, 1, chin);
    c.pts(linePx([[27, 19.5], [33, 17], [42, 17], [48, 19.5]]), HJ.l, 1, frame);
    c.pts(linePx([[22.2, 30], [22, 40]]), HJ.d, 1, frame); c.pts(linePx([[52.8, 30], [53, 40]]), HJ.d, 1, frame);
    c.put(and(edge(fc), not(F)), HJ.o);
    c.put(and(dil(F), fc, not(F)), HJ.d, 0.6);
    if (acc.has("pin")) c.tpl(49, 25, [".Y.", "YWY", ".Y."], { Y: ["#F2C34E"], W: ["#FFF4CC"] });
    if (acc.has("flower")) c.tpl(48, 23, [".P.P.", "PPYPP", ".PPP.", "..P.."], { P: ["#F6A9C4"], Y: ["#F6D36B"] });
    if (acc.has("ladybug")) c.tpl(48, 24, LADYBUG, LADYBUG_PAL);
  } else {
    const fr = fringe(bangs);
    const hb = hairBack(style);
    let fm = empty();
    for (const P of fr.clumps) fm = or(fm, poly(P));
    fm = or(fm, and(hb, not(F), yy((y) => y < 34)));
    fm = and(fm, or(hb, dil(F)));
    c.put(fm, H.b);
    for (const P of fr.strands) c.pts(linePx(P), H.d, 0.85, fm);
    if (fr.part) c.pts(linePx(fr.part), H.d, 1, fm);
    c.put(and(edge(fm), F), mix(H.b, s0, 0.35));
    c.put(and(dil(and(F, not(fm))), fm, not(edge(fm))), H.d, 0.5);
    c.put(and(dil(F), not(F), hb, yy((y) => y >= 30 && y < 50)), H.d, 0.85);
    c.put(and(edge(fm), not(F), not(hb)), H.o);
  }
  // ---- hats
  if (hat === "beanie" || hat === "beanie-pink" || hat === "beanie-brown" || hat === "headband") {
    const base = ({ beanie: "#6F8F6A", "beanie-pink": "#E8A9C0", "beanie-brown": "#A08670", headband: "#A08670" } as Record<string, string>)[hat];
    const T = tones(base), spk = mix(base, "#FFFFFF", 0.72);
    const m = hat === "headband" ? and(ell(CX, 31, 17.8, 16.3), not(ell(CX, 32.6, 16.6, 13.6)), yy((y) => y < 31)) : and(ell(CX, 23, 17.6, 11), yy((y) => y < 27.5));
    c.put(m, T.b); c.put(and(m, yy((y) => y > (hat !== "headband" ? 24 : 99))), T.d, 0.45);
    c.put(edge(m), T.o);
    for (const [x, y] of [[23, 24], [25, 20], [28, 17], [31, 15], [35, 14], [40, 14], [44, 15], [47, 17], [50, 20], [52, 24], [27, 22], [33, 18], [39, 17], [45, 19], [30, 24], [37, 21], [44, 23], [22, 27], [53, 27], [36, 16], [42, 18]])
      if (m[y * N + x]) c.px(x, y, spk);
    if (hat !== "headband") c.pts(range(22, 54).filter((x) => x % 2 && m[26 * N + x]).map((x) => [x, 26] as Pt), T.d);
  }
  if (hat === "bear") {
    const T = tones("#A88866");
    const e2 = or(ell(23, 14, 4, 4), ell(52, 14, 4, 4)); c.put(e2, T.b); c.put(edge(e2), T.o);
    c.put(or(ell(23, 14.5, 2, 2), ell(52, 14.5, 2, 2)), T.d);
    const m = and(ell(CX, 23, 17.8, 11), yy((y) => y < 27.5)); c.put(m, T.b);
    for (const y of [15, 19, 23]) c.put(and(m, yy((v) => Math.abs(v - y - 0.5) < 0.6)), mix("#A88866", "#FFFFFF", 0.45));
    c.put(edge(m), T.o);
  }
  if (hat === "beret") {
    const T = tones("#C9455E");
    const m = and(ell(33, 17, 16, 6.5), yy((y) => y < 21.5)); c.put(m, T.b); c.put(and(m, yy((y) => y > 19)), T.d); c.put(edge(m), T.o);
    c.pts([[33, 10], [33, 9], [34, 9]], T.o); c.pts(linePx([[22, 15], [30, 12], [38, 12]]), T.l, 1, m);
  }
  if (hat === "grad") {
    // graduation cap: a band round the head, a flat board on top, a gold button and tassel
    const band = and(ell(CX, 23.5, 16.8, 8.5), yy((y) => y < 27.5 && y > 16));
    c.put(band, "#2E3350"); c.put(and(band, yy((y) => y > 25)), "#262A44"); c.put(edge(band), "#151829");
    const board = poly([[CX, 8.5], [61, 14.5], [CX, 20.5], [14, 14.5]]);
    c.put(board, "#3A4060"); c.put(and(board, yy((y) => y > 15.5)), "#2B3050"); c.put(edge(board), "#151829");
    c.pts(linePx([[20, 14], [CX, 10]]), "#555C80", 1, board);
    c.pts([[37, 14], [38, 14]], "#F2C94C"); c.pts(linePx([[38, 14], [54, 16], [55, 18]]), "#E7B93C");
    c.pts(range(18, 26).map((y) => [55, y] as Pt), "#E7B93C");
    c.tpl(54, 25, ["YYY", "YYY", "Y.Y"], { Y: ["#F2C94C"] });
  }
  if (hat === "catears") {
    const m = and(ell(CX, 31, 17.8, 16.3), not(ell(CX, 32.2, 16.8, 14.6)), yy((y) => y < 31));
    c.put(m, "#2B2630"); c.put(edge(m), "#141018");
    const ear: Pt[] = [[22.5, 22], [25.5, 11.5], [31.5, 18.5]];
    const em = or(poly(ear), poly(mirror(ear)));
    c.put(em, "#2B2630"); c.put(edge(em), "#141018");
    const inn: Pt[] = [[24.5, 20], [25.8, 14.5], [29, 18.6]];
    c.put(or(poly(inn), poly(mirror(inn))), "#F29AB9");
  }
  if (hat === "bucket") {
    const T = tones("#F4E3D2");
    const crown = and(ell(CX, 21, 15.5, 9), yy((y) => y < 26));
    const brim = and(ell(CX, 26.2, 21, 3.8), not(crown));
    c.put(crown, T.b); c.put(and(crown, yy((y) => y > 22.5)), T.d, 0.5); c.put(edge(crown), T.o);
    c.put(brim, T.m); c.put(edge(brim), T.o);
    c.pts(linePx([[26, 15], [33, 13], [41, 13]]), T.l, 1, crown);
  }
  if (hat === "pompom") {
    const T = tones("#F29AB9");
    const m = and(ell(CX, 23, 17.6, 11), yy((y) => y < 27.5));
    c.put(m, T.b); c.put(and(m, yy((y) => y > 22.5)), T.m); c.put(edge(m), T.o);
    c.pts(range(22, 54).filter((x) => x % 2 && m[24 * N + x]).map((x) => [x, 24] as Pt), T.d);
    c.pts(range(22, 54).filter((x) => x % 2 === 0 && m[26 * N + x]).map((x) => [x, 26] as Pt), T.d);
    const pom = ell(CX, 11, 4.6, 4); c.put(pom, "#FFFFFF"); c.put(edge(pom), "#C9CCD9");
    c.pts([[36, 10], [39, 11], [37, 13]], "#E4E6F2");
  }
  if (hat === "flowercrown") {
    const cols2 = ["#F6A9C4", "#F6D36B", "#FFFFFF", "#C8B6E8", "#F6A9C4", "#F6D36B"];
    [[24, 23], [28.5, 19.5], [34, 17.5], [40, 17.5], [45.5, 19.5], [50, 23]].forEach(([x, y], k) => {
      if (k < 5) c.pts(linePx([[x + 2, y + 1], [x + 5, y]]), "#5BA35B");
      c.tpl(Math.round(x) - 1, Math.round(y) - 1, [".P.", "PYP", ".P."], { P: [cols2[k]], Y: [k % 2 ? "#E8808F" : "#F2C94C"] });
    });
  }
  if (hat === "tiara") c.tpl(32, 14, [".....Y.....", "..Y.YPY.Y..", ".YLYYYYYLY.", "YYYYYYYYYYY"], { Y: ["#F2C94C"], P: ["#F0709E"], L: ["#FFF4CC"] });
  if (hat === "earmuffs") {
    const band = and(ell(CX, 30, 19, 18.6), not(ell(CX, 30.5, 17.9, 17.5)), yy((y) => y < 30));
    c.put(band, "#F29AB9"); c.put(edge(band), "#C8668A");
    for (const ex of [20.5, 54.5]) {
      const m = ell(ex, 38.5, 4.2, 5.2); c.put(m, "#FFF1F5"); c.put(edge(m), "#E8A9C0");
      c.pts([[Math.round(ex) - 1, 36], [Math.round(ex) + 1, 38], [Math.round(ex) - 1, 40], [Math.round(ex) + 1, 42]], "#F6C9D4");
    }
  }
  // ---- hair accessories
  if (acc.has("bow"))
    c.tpl(30, 12, ["XXXX.......XXXX", "XWWXX.....XXWWX", "XWWWXXXOXXXWWWX", "XWWWXXOOOXXWWWX", "XWWXX.XOX.XXWWX", "XXXX..X.X..XXXX", ".....X...X....."], { X: ["#9AA8CC"], W: ["#EEF3FB"], O: ["#C9D2EA"] });
  const hatDown = hat === "beanie" || hat === "beanie-pink" || hat === "beanie-brown" || hat === "bear" || hat === "grad";
  if (acc.has("clip")) {
    const [x0, y0] = hatDown ? [45, 27] : [44, 22];
    c.tpl(x0, y0, ["WWWW.", "GWWWW", ".WWWW", "WWWG."], { W: ["#F4F6FB"], G: ["#AEB8D0"] });
  }
  if (acc.has("starclip")) { c.tpl(25, 23, [".Y.", "YYY", "Y.Y"], { Y: ["#F6D36B"] }); c.tpl(29, 21, [".Y.", "YYY", "Y.Y"], { Y: ["#F6D36B"] }); }
  if (acc.has("ladybug") && !hijab) { const [x0, y0] = hatDown ? [45, 27] : [44, 22]; c.tpl(x0, y0, LADYBUG, LADYBUG_PAL); }
  if (acc.has("scrunchie") && !hijab) {
    const [x0, y0] = style === "ponytail" ? [52, 29] : style === "bun" || style === "halfup" ? [35, 14] : [25, 21];
    c.tpl(x0, y0, [".PPP.", "PLPLP", "PPPPP", ".PDP."], { P: ["#F6A9C4"], L: ["#FFD3E0"], D: ["#D47A9C"] });
  }
  if (acc.has("butterflies") && !hijab) for (const [x0, y0] of [[24, 24], [26, 29]]) c.tpl(x0, y0, ["BB.BB", "BLKLB", ".BKB.", "B...B"], { B: ["#8FC3F0"], L: ["#D3E7FB"], K: ["#2E3F5C"] });
  if (acc.has("pencil")) {
    c.pts(linePx([[51, 36], [57, 27]]), "#F2C94C"); c.pts(linePx([[52, 36], [58, 27]]), "#D9A43A");
    c.px(57, 26, "#F29AB9"); c.px(58, 26, "#F29AB9"); c.px(50, 37, "#F4E3D2"); c.px(50, 38, "#2B2630");
  }
  if (acc.has("glasses")) {
    const fr = "#4A3A44";
    for (const x0 of [24, 41])
      c.pts([...range(x0, x0 + 10).map((x) => [x, 32] as Pt), ...range(x0, x0 + 10).map((x) => [x, 39] as Pt), ...range(32, 40).map((y) => [x0, y] as Pt), ...range(32, 40).map((y) => [x0 + 9, y] as Pt)], fr);
    c.pts(range(34, 41).map((x) => [x, 34] as Pt), fr);
  }
  if (acc.has("headphones")) {
    const T = tones("#F2A6C0");
    const band = and(ell(CX, 30, 19.5, 19), not(ell(CX, 30.5, 17.8, 17.4)), yy((y) => y < 30));
    c.put(band, T.b); c.put(edge(band), T.o);
    for (const ex of [20.5, 54.5]) { const cup = ell(ex, 38, 3.2, 5); c.put(cup, T.b); c.put(edge(cup), T.o); c.put(ell(ex, 37, 1.4, 2.4), T.l); }
  }

  const out = new Uint8ClampedArray(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    out[i * 4] = Math.floor(c.a[i * 3]); out[i * 4 + 1] = Math.floor(c.a[i * 3 + 1]); out[i * 4 + 2] = Math.floor(c.a[i * 3 + 2]); out[i * 4 + 3] = 255;
  }
  return out;
}

const LADYBUG = [".kkk.", "RRkRR", "RKRKR", "RWRRR", ".RKR."];
const LADYBUG_PAL: Pal = { k: ["#1C1416"], R: ["#E0413C"], K: ["#1C1416"], W: ["#FFB3AE"] };
