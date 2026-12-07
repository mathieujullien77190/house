// Génère les maquettes SVG de l'inventaire (mobile/ et desktop/) : node generate.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = import.meta.dirname;
const C = { page: '#e9ecf1', bg: '#f6f7f9', card: '#ffffff', text: '#1b1f27', muted: '#5d6675', line: '#c9cfd9', accent: '#2f7de1', green: '#1f9d6b', orange: '#d98a1c', danger: '#d64545', switch: '#7a4fd6', tint: '#e6f0fc', aiBg: '#f5f1fd' };
const TAG = { g: C.green, o: C.orange, d: C.danger, a: C.accent, s: C.switch, m: C.muted };
const FONT = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cw = (ch, fs, b) => {
  if (ch.codePointAt(0) > 0x2000) return fs * 1.3;
  if (ch === ' ') return fs * 0.28;
  if (/[ilIjtf.,'’:;!|()]/.test(ch)) return fs * 0.3;
  if (/[mwMW]/.test(ch)) return fs * 0.86;
  if (/[A-ZÀ-Ý]/.test(ch)) return fs * (b ? 0.68 : 0.64);
  return fs * (b ? 0.57 : 0.54);
};
const tw = (s, fs = 13, b = 0) => [...String(s)].reduce((a, ch) => a + cw(ch, fs, b), 0);
const fit = (s, fs, max, b) => {
  if (tw(s, fs, b) <= max) return s;
  const a = [...s];
  while (a.length && tw(a.join('') + '…', fs, b) > max) a.pop();
  return a.join('').trimEnd() + '…';
};
const wrap = (s, fs, max, b) => {
  const out = [];
  let cur = '';
  for (const word of String(s).split(' ')) {
    const next = cur ? cur + ' ' + word : word;
    if (cur && tw(next, fs, b) > max) { out.push(cur); cur = word; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
};
const n = (v) => Math.round(v * 10) / 10;

const T = (x, y, s, { fs = 13, fill = C.text, b = 0, a = 'start', max } = {}) => {
  const str = max ? fit(String(s), fs, max, b) : s;
  return `<text x="${n(x)}" y="${n(y)}" font-size="${fs}" fill="${fill}"${b ? ' font-weight="600"' : ''}${a !== 'start' ? ` text-anchor="${a}"` : ''}>${esc(str)}</text>`;
};
const R = (x, y, w, h, { r = 0, fill = C.card, stroke, sw = 1, extra = '' } = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${r}"` : ''} fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${extra}/>`;
const L = (x1, y1, x2, y2, stroke = C.line) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}"/>`;
const E = (x, y, ch, fs) => `<text x="${n(x)}" y="${n(y)}" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${esc(ch)}</text>`;
const pill = (x, y, w, t, color) => R(x, y, w, 18, { r: 6, fill: TAG[color] || C.muted }) + T(x + w / 2, y + 13, t, { fs: 11, fill: '#fff', b: 1, a: 'middle' });
const pillW = (t) => tw(t, 11, 1) + 14;

// Repères des composants déjà écrits. Cachés par défaut : index.html les allume.
// Rouge plein : le composant de @house/ui (Storybook) fait le travail tel quel.
// Orange pointillé (« ≈ ») : un composant existant fait presque le travail, à adapter ou à étendre.
const RED = '#e0001a', ORANGE = '#e07a00';
const hl = (x, y, w, h, name, label = true, near = false) => {
  const c = near ? ORANGE : RED, t = near ? '≈ ' + name : name;
  return `<g class="hl" display="none">` + R(x - 2, y - 2, w + 4, h + 4, { r: 6, fill: 'none', stroke: c, sw: 2, extra: near ? ' stroke-dasharray="5 3"' : '' })
    + (label ? R(x - 3, Math.max(y - 14, 1), tw(t, 9, 1) + 10, 12, { r: 3, fill: c }) + T(x + 2, Math.max(y - 14, 1) + 9, t, { fs: 9, fill: '#fff', b: 1 }) : '') + '</g>';
};
const ui = (name, item) => (x, y, w) => { const [a, h] = item(x, y, w); return [a + hl(x, y, w, h, name), h]; };
const near = (name, item) => (x, y, w) => { const [a, h] = item(x, y, w); return [a + hl(x, y, w, h, name, true, true), h]; };

// --- Dessins ---------------------------------------------------------------
const rnd = (seed) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
// Faux QR code (dessin, non lisible).
const qrSvg = (x, y, size, seed) => {
  const m = 21, r = rnd(seed * 7919 + 1), cs = [[0, 0], [m - 7, 0], [0, m - 7]];
  const inF = (px, py) => cs.some(([a, b]) => px >= a - 1 && px < a + 8 && py >= b - 1 && py < b + 8);
  let d = '';
  for (let py = 0; py < m; py++) for (let px = 0; px < m; px++) if (!inF(px, py) && r() > 0.52) d += `M${px} ${py}h1v1h-1z`;
  const f = cs.map(([a, b]) => `<path d="M${a} ${b}h7v7h-7zM${a + 1} ${b + 1}v5h5v-5z" fill-rule="evenodd"/><rect x="${a + 2}" y="${b + 2}" width="3" height="3"/>`).join('');
  const p = size * 0.08;
  return R(x, y, size, size, { r: 4, fill: '#fff', stroke: C.line }) + `<g transform="translate(${n(x + p)},${n(y + p)}) scale(${n((size - 2 * p) / m * 100) / 100})" fill="#000"><path d="${d}"/>${f}</g>`;
};
const barSvg = (x, y, w, h, seed) => {
  const r = rnd(seed + 3);
  let cx = 0, out = '';
  while (cx < w) { const bw = 1 + Math.floor(r() * 3); out += `<rect x="${n(x + cx)}" y="${n(y)}" width="${bw}" height="${h}"/>`; cx += bw + 1 + Math.floor(r() * 3); }
  return `<g fill="#000">${out}</g>`;
};
// La maison en perspective isométrique : une pièce allumée, un meuble repéré.
const houseSvg = (x, y, s) => `<g transform="translate(${n(x)},${n(y)}) scale(${s})">
<g transform="matrix(.866,.5,-.866,.5,135,42)">
<rect x="6" y="6" width="200" height="140" fill="${C.line}"/>
<g stroke="${C.muted}" stroke-width="1.6" fill="${C.card}">
<rect x="0" y="0" width="110" height="80"/><rect x="110" y="0" width="90" height="60"/><rect x="110" y="60" width="90" height="20"/>
<rect x="0" y="80" width="80" height="60"/><rect x="80" y="80" width="60" height="60" fill="#c8dcf7" stroke="${C.accent}" stroke-width="2.4"/><rect x="140" y="80" width="60" height="60"/>
</g>
<g fill="${C.line}" stroke="${C.muted}" stroke-width=".8">
<rect x="8" y="8" width="40" height="14"/><rect x="70" y="30" width="24" height="16"/><rect x="116" y="4" width="78" height="10"/>
<rect x="6" y="88" width="34" height="40"/><rect x="150" y="118" width="40" height="16"/><rect x="112" y="108" width="22" height="26"/>
</g>
<rect x="84" y="83" width="30" height="9" fill="${C.accent}" stroke="${C.text}"/>
</g>
<g font-size="9.5" fill="${C.muted}" text-anchor="middle" font-weight="600" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" paint-order="stroke">
<text x="150" y="92">Salon · 184</text><text x="243" y="132">Cuisine · 312</text><text x="210" y="156">Couloir · 26</text>
<text x="76" y="120">Chambre · 97</text><text x="186" y="186">Sdb · 58</text><text x="134" y="168" fill="${C.accent}">Chambre Matou · 121</text>
</g>
<circle cx="146" cy="134" r="14" fill="${C.accent}" opacity=".22"/><circle cx="146" cy="134" r="7" fill="${C.accent}" opacity=".45"/>
<path d="M146 134l-9-16a10.5 10.5 0 1 1 18 0z" fill="${C.danger}" stroke="#fff" stroke-width="1.5"/><circle cx="146" cy="112" r="3.6" fill="#fff"/>
</g>`;

// --- Composants : (x, y, largeur) => [svg, hauteur] --------------------------
const col = (x, y, w, items, gap = 10) => {
  let s = '', cy = y;
  for (const it of items) { if (!it) continue; const [a, h] = it(x, cy, w); s += a; cy += h + gap; }
  return [s, cy - y - gap];
};
const stack = (items, gap = 6) => (x, y, w) => col(x, y, w, items, gap);
const grid = (cells, o = {}) => (x, y, w) => {
  const gap = o.gap ?? 8, fixed = o.widths || [];
  const used = cells.reduce((a, _, i) => a + (fixed[i] || 0), 0), flex = cells.filter((_, i) => !fixed[i]).length;
  const fw = (w - used - gap * (cells.length - 1)) / (flex || 1);
  let s = '', cx = x, mh = 0;
  cells.forEach((c, i) => { const wd = fixed[i] || fw; const [a, h] = c(cx, y, wd); s += a; mh = Math.max(mh, h); cx += wd + gap; });
  return [s, mh];
};
const txt = (str, o = {}) => (x, y, w) => {
  const fs = o.fs || 13, lh = Math.round(fs * 1.4), ls = wrap(str, fs, w, o.b);
  return [ls.map((l, i) => T(x, y + fs + i * lh - 1, l, { fs, fill: o.fill, b: o.b })).join(''), ls.length * lh];
};
const crumb = (parts, o = {}) => (x, y, w) => {
  let s = '', cx = x;
  parts.forEach((p, i) => {
    if (i) { s += T(cx + 4, y + 13, '›', { fs: 12, fill: C.muted }); cx += 14; }
    s += T(cx, y + 13, p, { fs: o.fs || 12, b: 1 }); cx += tw(p, o.fs || 12, 1);
  });
  return [s, 18];
};
const card = (title, link, items, o = {}) => (x, y, w) => {
  const p = o.pad ?? 12, sep = o.sep !== false, gap = o.gap ?? 0;
  let head = '', cy = y + p;
  if (title) {
    head = T(x + p, cy + 10, title.toUpperCase(), { fs: 10.5, fill: C.muted, b: 1 }) + (link ? T(x + w - p, cy + 10, link, { fs: 11.5, fill: C.accent, a: 'end' }) : '');
    head += hl(x + p, cy, tw(title.toUpperCase(), 10.5, 1), 13, 'SectionTitle');
    cy += 22;
  }
  let s = '';
  items.filter(Boolean).forEach((it, i) => {
    if (i && sep) s += L(x + p, cy, x + w - p, cy);
    const [a, h] = it(x + p, cy, w - 2 * p); s += a; cy += h + gap;
  });
  const h = Math.max(cy - gap + p - y, o.minH || 0);
  return [R(x, y, w, h, { r: 12, fill: o.fill || C.card, stroke: o.stroke || C.line }) + head + s + (title ? hl(x, y, w, h, 'Collapsible', true, true) : ''), h];
};
const row = (o) => (x, y, w) => {
  const h = o.sub ? 46 : 34, my = y + h / 2;
  let s = '', lx = x + (o.indent || 0), rx = x + w;
  if (o.sel) s += R(x - 6, y + 2, w + 12, h - 4, { r: 8, fill: C.tint });
  if (o.caret !== undefined) { s += T(lx, my + 4, o.caret, { fs: 11, fill: C.muted }); lx += 16; }
  if (o.chk !== undefined) {
    const col2 = o.chk === 'on' ? C.green : o.chk === 'no' ? C.danger : null;
    s += R(lx, my - 9, 18, 18, { r: 5, fill: col2 || C.card, stroke: col2 || C.line, sw: 2 });
    if (col2) s += T(lx + 9, my + 4, o.chk === 'on' ? '✓' : '✕', { fs: 11, fill: '#fff', b: 1, a: 'middle' });
    s += hl(lx, my - 9, 18, 18, 'Checkbox');
    lx += 28;
  }
  if (o.ico) { s += R(lx, my - 17, 34, 34, { r: 8, fill: C.bg, stroke: C.line }) + E(lx + 17, my, o.ico, 17); lx += 44; }
  if (o.tag) { const pw = pillW(o.tag); s += pill(rx - pw, my - 9, pw, o.tag, o.color); rx -= pw + 8; }
  else if (o.q) { s += T(rx, my + 4, o.q, { fs: 12, fill: C.muted, a: 'end' }); rx -= tw(o.q, 12) + 8; }
  else if (o.btn) { const bw = tw(o.btn, 12, 1) + 20; s += R(rx - bw, my - 13, bw, 26, { r: 8, stroke: C.line }) + T(rx - bw / 2, my + 4, o.btn, { fs: 12, b: 1, a: 'middle' }) + hl(rx - bw, my - 13, bw, 26, 'Button'); rx -= bw + 8; }
  else if (o.chev) { s += T(rx, my + 5, '›', { fs: 16, fill: C.muted, a: 'end' }); rx -= 14; }
  const max = rx - lx;
  if (o.sub) s += T(lx, my - 3, o.t, { b: 1, max, fill: o.fill }) + T(lx, my + 13, o.sub, { fs: 12, fill: C.muted, max });
  else s += T(lx, my + 4.5, o.t, { b: 1, max, fill: o.fill });
  return [s, h];
};
const chips = (list, o = {}) => (x, y, w) => {
  let s = '', cx = x, cy = y;
  for (const c of list) {
    const t = c.t ?? c, on = !!c.on, wd = tw(t, 12, on) + 20;
    if (cx + wd > x + w && cx > x) { if (o.nowrap) break; cx = x; cy += 30; }
    s += R(cx, cy, wd, 24, { r: 12, fill: on ? C.accent : C.card, stroke: on ? C.accent : C.line }) + T(cx + wd / 2, cy + 16, t, { fs: 12, fill: on ? '#fff' : C.text, b: on ? 1 : 0, a: 'middle' });
    cx += wd + 6;
  }
  return [s + hl(x, y, w, cy - y + 24, 'ValueChips', true, true), cy - y + 24];
};
const tags = (list) => (x, y) => {
  let s = '', cx = x;
  for (const [t, color] of list) { const pw = pillW(t); s += pill(cx, y, pw, t, color); cx += pw + 6; }
  return [s, 18];
};
const seg = (list, on = 0) => (x, y, w) => {
  const sw = w / list.length;
  let s = R(x, y, w, 30, { r: 10, stroke: C.line });
  list.forEach((t, i) => {
    if (i === on) s += R(x + i * sw + 2, y + 2, sw - 4, 26, { r: 8, fill: C.accent });
    s += T(x + i * sw + sw / 2, y + 19.5, t, { fs: 12, fill: i === on ? '#fff' : C.muted, b: i === on ? 1 : 0, a: 'middle', max: sw - 8 });
  });
  return [s + hl(x, y, w, 30, 'Tabs'), 30];
};
const btns = (list, o = {}) => (x, y, w) => {
  const h = o.small ? 28 : 38, gap = 8, bw = (w - gap * (list.length - 1)) / list.length;
  return [list.map((b, i) => {
    const t = b.t ?? b, p = !!b.p, bx = x + i * (bw + gap);
    return R(bx, y, bw, h, { r: o.small ? 8 : 10, fill: p ? C.accent : C.card, stroke: p ? C.accent : C.line }) + T(bx + bw / 2, y + h / 2 + 4.5, t, { fs: o.small ? 12 : 13, fill: p ? '#fff' : C.text, b: 1, a: 'middle', max: bw - 10 }) + hl(bx, y, bw, h, 'Button', i === 0);
  }).join(''), h];
};
const input = (value, o = {}) => (x, y, w) => {
  let s = R(x, y, w, 38, { r: 10, stroke: o.stroke || C.line }), lx = x + 12, rx = x + w - 12;
  if (o.pre) { s += E(lx + 7, y + 19, o.pre, 14); lx += 24; }
  if (o.tag) { const pw = pillW(o.tag); s += pill(rx - pw, y + 10, pw, o.tag, o.color || 's'); rx -= pw + 8; }
  if (o.suf) { s += T(rx, y + 24, o.suf, { fs: 13, fill: C.muted, a: 'end' }); rx -= tw(o.suf, 13) + 8; }
  s += T(lx, y + 23.5, value, { fill: o.muted ? C.muted : C.text, max: rx - lx });
  s += o.suf === '▾' ? hl(x, y, w, 38, 'Select') : hl(x, y, w, 38, 'KeyForm', true, true);
  return [s, 38];
};
const field = (label, value, o = {}) => (x, y, w) => {
  const [a] = input(value, o)(x, y + 18, w);
  return [T(x, y + 11, label, { fs: 11.5, fill: C.muted }) + a, 56];
};
const labeled = (label, item) => (x, y, w) => { const [a, h] = item(x, y + 18, w); return [T(x, y + 11, label, { fs: 11.5, fill: C.muted }) + a, h + 18]; };
const stats = (list) => ui('Totals', grid(list.map(([v, l]) => (x, y, w) => [R(x, y, w, 58, { r: 12, stroke: C.line }) + T(x + 12, y + 27, v, { fs: 20, b: 1 }) + T(x + 12, y + 46, l, { fs: 11.5, fill: C.muted, max: w - 16 }), 58])));
const hero = (ch, h, cap) => near('SnapshotImage', (x, y, w) => [R(x, y, w, h, { r: 12, stroke: C.line }) + E(x + w / 2, y + h / 2, ch, h * 0.5) + (cap ? T(x + w - 8, y + h - 8, cap, { fs: 11, fill: C.muted, a: 'end' }) : ''), h]);
const qrI = (seed, size) => (x, y) => [qrSvg(x, y, size, seed), size];
const kv = (pairs) => ui('SpecList', (x, y, w) => [pairs.map(([k, v], i) => T(x, y + 13 + i * 20, k, { fs: 12.5, fill: C.muted }) + T(x + 74, y + 13 + i * 20, v, { fs: 12.5, b: 1, max: w - 74 })).join(''), pairs.length * 20]);
const progress = (label, pct) => (x, y, w) => [T(x, y + 12, label, { fs: 12, b: 1 }) + R(x, y + 20, w, 6, { r: 3, fill: C.line }) + R(x, y + 20, w * pct, 6, { r: 3, fill: C.green }), 26];
const ai = (title, items) => near('AiChat (WebApp)', card(null, null, [txt('✦ ' + title, { fs: 12, fill: C.switch, b: 1 }), ...items], { stroke: C.switch, fill: C.aiBg, sep: false, gap: 4 }));
const bubble = (str) => (x, y, w) => {
  const ls = wrap(str, 13, w * 0.85 - 22), bw = Math.max(...ls.map((l) => tw(l, 13))) + 24, h = ls.length * 18 + 14;
  return [R(x + w - bw, y, bw, h, { r: 14, fill: C.accent }) + ls.map((l, i) => T(x + w - bw + 12, y + 21 + i * 18, l, { fill: '#fff' })).join(''), h];
};
const house = (s) => near('House3D (WebApp)', (x, y, w) => [houseSvg(x + (w - 320 * s) / 2, y, s), 215 * s]);
const cam = (h) => (x, y, w) => {
  const bx = x + w / 2 - 105, by = y + h / 2 - 105, id = `cam${n(x)}_${n(y)}`;
  const corner = (cx, cy, dx, dy) => `<path d="M${cx} ${cy + dy * 34}V${cy + dy * 14}a14 14 0 0 ${dx * dy > 0 ? 1 : 0} ${dx * 14} ${-dy * 14}H${cx + dx * 34}" fill="none" stroke="#fff" stroke-width="3"/>`;
  const p1 = '📍 Garage › Établi › B-07', p2 = 'Rafale : 4', w1 = tw(p1, 12) + 20, w2 = tw(p2, 12) + 20;
  return [`<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2f38"/><stop offset=".6" stop-color="#101216"/><stop offset="1" stop-color="#23262d"/></linearGradient></defs>`
    + R(x, y, w, h, { r: 14, fill: `url(#${id})` })
    + R(x + 10, y + 10, w1, 24, { r: 12, fill: '#000', extra: ' opacity=".6"' }) + T(x + 20, y + 26, p1, { fs: 12, fill: '#fff' })
    + R(x + w - 10 - w2, y + 10, w2, 24, { r: 12, fill: '#000', extra: ' opacity=".6"' }) + T(x + w - 20, y + 26, p2, { fs: 12, fill: '#fff', a: 'end' })
    + corner(bx, by, 1, 1) + corner(bx + 210, by, -1, 1) + corner(bx, by + 210, 1, -1) + corner(bx + 210, by + 210, -1, -1)
    + R(bx + 22, by + 68, 166, 74, { r: 6, fill: '#fff' }) + barSvg(bx + 32, by + 76, 146, 44, 7) + T(bx + 105, by + 135, '3 017620 422003', { fs: 11, fill: '#000', a: 'middle' })
    + L(bx + 10, by + 96, bx + 200, by + 96, C.danger) + R(bx + 10, by + 95, 190, 2, { fill: C.danger })
    + T(x + w / 2, y + h - 14, 'Viser un code-barres ou un QR code', { fs: 12.5, fill: '#fff', a: 'middle' }), h];
};
const a4 = (labels, cols) => (x, y, w) => {
  const g = 6, p = 8, cwd = (w - 2 * p - g * (cols - 1)) / cols, rows = Math.ceil(labels.length / cols), h = rows * 46 + (rows - 1) * g + 2 * p;
  let s = R(x, y, w, h, { r: 6, fill: '#fff', stroke: C.line });
  labels.forEach(([seed, name, l2], i) => {
    const lx = x + p + (i % cols) * (cwd + g), ly = y + p + Math.floor(i / cols) * (46 + g);
    s += R(lx, ly, cwd, 46, { r: 4, fill: '#fff', stroke: '#b9bfca', extra: ' stroke-dasharray="3 2"' }) + qrSvg(lx + 5, ly + 5, 36, seed)
      + T(lx + 46, ly + 19, name, { fs: 10.5, fill: '#000', b: 1, max: cwd - 50 }) + T(lx + 46, ly + 33, l2, { fs: 9.5, fill: '#333', max: cwd - 50 });
  });
  return [s, h];
};
const table = (cols, rows) => (x, y, w) => {
  const used = cols.reduce((a, c) => a + (c.w || 0), 0), fw = w - used;
  const xs = []; let cx = x; cols.forEach((c) => { xs.push(cx); cx += c.w || fw; });
  let s = cols.map((c, i) => T(xs[i], y + 14, c.t.toUpperCase(), { fs: 10.5, fill: C.muted, b: 1 })).join(''), cy = y + 24;
  rows.forEach((r) => {
    s += L(x, cy, x + w, cy);
    if (r.sel) s += R(x - 6, cy + 2, w + 12, 42, { r: 8, fill: C.tint });
    r.c.forEach((cell, i) => {
      const cwd = (cols[i].w || fw) - 10, my = cy + 23;
      if (cell == null) return;
      if (cell.ico) s += R(xs[i], my - 16, 32, 32, { r: 8, fill: C.bg, stroke: C.line }) + E(xs[i] + 16, my, cell.ico, 16) + T(xs[i] + 42, my - 3, cell.t, { b: 1, max: cwd - 42 }) + T(xs[i] + 42, my + 13, cell.sub, { fs: 12, fill: C.muted, max: cwd - 42 });
      else if (cell.tag) s += pill(xs[i], my - 9, pillW(cell.tag), cell.tag, cell.color);
      else s += T(xs[i], my + 4.5, cell, { fs: 12.5, fill: C.muted, max: cwd });
    });
    cy += 46;
  });
  return [s + hl(x, y, w, cy - y, 'DataTable'), cy - y];
};
const space = (h) => () => ['', h];

// --- Cadres ------------------------------------------------------------------
const svgDoc = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${FONT}" font-size="13">\n${body}\n</svg>\n`;
const icoBox = (x, y, ch) => R(x, y, 30, 30, { r: 8, stroke: C.line }) + E(x + 15, y + 15, ch, 14);
const TABS = [['accueil', '⌂', 'Accueil'], ['recherche', '🔍', 'Recherche'], ['scanner', '▣', 'Scanner'], ['maison', '◈', 'Maison 3D'], ['plus', '☰', 'Plus']];

const phone = ({ bar, tab, items, sheet }) => {
  const W = 360, [body, bh] = col(12, 56, W - 24, items);
  const H = Math.max(740, 56 + bh + 12 + 58);
  let s = R(0, 0, W, H, { fill: C.bg }) + body;
  if (sheet) {
    const [, sh] = col(14, 0, W - 28, sheet);
    const sy = H - 58 - sh - 30, [sv] = col(14, sy + 18, W - 28, sheet);
    s += R(0, 46, W, H - 104, { fill: '#000', extra: ' opacity=".4"' }) + R(0, sy, W, sh + 60, { r: 18, stroke: C.line }) + R(W / 2 - 20, sy + 7, 40, 4, { r: 2, fill: C.line }) + sv;
  }
  // barre du haut
  s += R(0, 0, W, 46, {}) + L(0, 46, W, 46);
  let lx = 12;
  if (bar.back) { s += icoBox(lx, 8, '‹'); lx += 38; }
  let rx = W - 12;
  (bar.icons || []).slice().reverse().forEach((ic) => { s += icoBox(rx - 30, 8, ic); rx -= 36; });
  if (bar.tag) { const pw = pillW(bar.tag); s += pill(rx - pw, 14, pw, bar.tag, 's'); rx -= pw + 8; }
  if (bar.right) { s += T(rx, 28, bar.right, { fs: 12, fill: C.muted, a: 'end' }); rx -= tw(bar.right, 12) + 8; }
  s += T(lx, 28.5, bar.t, { fs: 14.5, b: 1, max: rx - lx });
  if (bar.small) s += T(lx + tw(bar.t, 14.5, 1) + 8, 28.5, bar.small, { fs: 12.5, fill: C.muted });
  s += `<g class="hl" display="none">` + R(2, 2, W - 4, 42, { r: 6, fill: 'none', stroke: RED, sw: 2 }) + R(W / 2 - 22, 2, 44, 12, { r: 3, fill: RED }) + T(W / 2, 11, 'TopBar', { fs: 9, fill: '#fff', b: 1, a: 'middle' }) + '</g>';
  // onglets du bas
  const ty = H - 58, twd = W / 5;
  s += R(0, ty, W, 58, {}) + L(0, ty, W, ty);
  TABS.forEach(([id, ic, label], i) => {
    const cx = i * twd + twd / 2, on = id === tab, fill = on ? C.accent : C.muted;
    if (id === 'scanner') s += `<circle cx="${cx}" cy="${ty + 6}" r="23" fill="${C.accent}"/>` + T(cx, ty + 13, ic, { fs: 19, fill: '#fff', a: 'middle' });
    else s += T(cx, ty + 25, ic, { fs: 17, fill, a: 'middle' });
    s += T(cx, ty + 46, label, { fs: 10.5, fill, b: on ? 1 : 0, a: 'middle' });
  });
  s += hl(4, ty + 4, W - 8, 50, 'TopBar (onglets)', true, true);
  return svgDoc(W, H, s);
};

const NAV = [['accueil', '⌂', 'Accueil'], ['recherche', '🔍', 'Recherche'], ['scanner', '▣', 'Scanner / ajouter'], ['maison', '◈', 'Maison 3D'], null,
  ['qr', '▦', 'Étiquettes QR'], ['lieux', '🗂', 'Emplacements'], ['suivi', '🔔', 'Suivi', '9'], ['listes', '🛒', 'Listes'], ['donnees', '⇅', 'Import / export']];
const SIDE = 216;

// Bureau : la barre d'onglets devient une colonne de gauche, le contenu passe en colonnes.
const desk = ({ nav, title, sub, crumbs, actions, cols }) => {
  const W = 1280, x0 = SIDE + 28, cw0 = W - x0 - 28, gap = 20, y0 = 136;
  const used = cols.reduce((a, c) => a + (c.w || 0), 0), flex = cols.filter((c) => !c.w).length;
  const fw = (cw0 - used - gap * (cols.length - 1)) / (flex || 1);
  let s = '', cx = x0, maxH = 0;
  cols.forEach((c) => { const wd = c.w || fw; const [a, h] = col(cx, y0, wd, c.items, 14); s += a; maxH = Math.max(maxH, h); cx += wd + gap; });
  const H = Math.max(800, y0 + maxH + 28);
  let o = R(0, 0, W, H, { fill: C.bg });
  // colonne de gauche
  o += R(0, 0, SIDE, H, {}) + L(SIDE, 0, SIDE, H) + T(20, 34, 'Inventaire', { fs: 17, b: 1 }) + T(108, 34, 'maison', { fs: 12.5, fill: C.muted });
  let ny = 64;
  NAV.forEach((it) => {
    if (!it) { o += L(16, ny + 8, SIDE - 16, ny + 8); ny += 18; return; }
    const [id, ic, label, badge] = it, on = id === nav;
    if (on) o += R(10, ny, SIDE - 20, 38, { r: 10, fill: C.tint });
    o += T(32, ny + 24, ic, { fs: 15, fill: on ? C.accent : C.muted, a: 'middle' }) + T(52, ny + 24, label, { fs: 13.5, fill: on ? C.accent : C.text, b: on ? 1 : 0 });
    if (badge) { const pw = pillW(badge); o += pill(SIDE - 20 - pw, ny + 10, pw, badge, 'd'); }
    ny += 42;
  });
  o += T(20, H - 22, '⚙  Réglages', { fs: 13, fill: C.muted });
  // barre du haut
  o += R(SIDE + 1, 0, W - SIDE - 1, 60, {}) + L(SIDE, 60, W, 60);
  o += input('Chercher un objet, une boîte… ou poser une question', { pre: '🔍', muted: true, tag: 'Claude' })(x0, 11, 460)[0];
  o += btns([{ t: '＋ Ajouter', p: 1 }])(W - 28 - 120, 11, 120)[0] + icoBox(W - 28 - 120 - 46, 15, '🔔');
  o += `<g class="hl" display="none">` + R(SIDE + 4, 3, W - SIDE - 8, 54, { r: 6, fill: 'none', stroke: RED, sw: 2 }) + R(SIDE + 4, 3, 44, 12, { r: 3, fill: RED }) + T(SIDE + 26, 12, 'TopBar', { fs: 9, fill: '#fff', b: 1, a: 'middle' }) + '</g>';
  o += hl(12, 62, SIDE - 24, 400, 'TopBar (onglets)', true, true) + hl(x0, crumbs ? 94 : 82, cw0, 32, 'PageHeader', true, true);
  // titre de page
  if (crumbs) o += crumb(crumbs, { fs: 12 })(x0, 76, 600)[0];
  o += T(x0, crumbs ? 116 : 104, title, { fs: 21, b: 1 });
  if (sub) o += T(x0 + tw(title, 21, 1) + 14, crumbs ? 116 : 104, sub, { fs: 13, fill: C.muted });
  if (actions) { const aw = actions.reduce((a, b) => a + tw(b.t ?? b, 12, 1) + 34, 0); o += btns(actions, { small: true })(W - 28 - aw, 86, aw)[0]; }
  return svgDoc(W, H, o + s);
};

// --- Contenus, communs au mobile et au bureau ---------------------------------
const aFaire = card('À faire', 'Tout voir', [
  row({ ico: '🧾', t: 'Garantie : aspirateur Dyson', sub: 'finit dans 12 jours', tag: '12 j', color: 'o' }),
  row({ ico: '🔋', t: 'Piles AA', sub: 'reste 2, seuil 4', tag: 'stock bas', color: 'd' }),
  row({ ico: '🪜', t: 'Escabeau', sub: 'prêté à Lucas depuis 3 semaines', tag: 'prêt', color: 'a' }),
]);
const parPiece = card('Par pièce', 'Vue 3D', [chips(['Salon · 184', 'Cuisine · 312', 'Garage · 406', 'Chambre · 97', 'Chambre Matou · 121', 'Salle de bain · 58', 'Volière · 44', 'Cellier · 26'])]);
const derniers = card('Derniers ajouts', null, [
  row({ ico: '🔌', t: 'Multiprise 6 prises', sub: 'Salon › Meuble TV', q: 'hier' }),
  row({ ico: '🧴', t: 'Lessive liquide 2 L', sub: 'Cellier › Étagère 2', q: '×3' }),
  row({ ico: '🔩', t: 'Vis à bois 4×40 (boîte)', sub: 'Garage › Établi › Boîte B-07', q: 'lun.' }),
]);
const codeLu = card(null, null, [row({ ico: '🧰', t: 'Code-barres lu : 3017620422003', sub: 'Produit trouvé : « Coffret embouts 32 pièces »', tag: '✓', color: 'g' })], { stroke: C.green, pad: 8 });
const modes = seg(['Ajouter', 'Ranger / déplacer', 'Sortir'], 0);
const facultatif = card('Facultatif', null, [
  row({ t: 'Garantie et facture', sub: "date d'achat, fin de garantie, photo du ticket", chev: 1 }),
  row({ t: 'Consommable', sub: "seuil d'alerte, date de péremption", chev: 1 }),
  row({ t: 'Notice, numéro de série, notes', sub: 'PDF ou photo', chev: 1 }),
]);
const aiAjout = ai('Claude propose', [txt("Catégorie « Outillage », étiquettes « bricolage, visseuse ». Tu as déjà un coffret d'embouts dans Garage › Armoire › B-02.")]);
const fEmplacement = field('Emplacement', 'Garage › Établi › Boîte B-07', { pre: '📍', tag: 'scanner QR', color: 'a' });
const fEtiquettes = labeled('Étiquettes', chips([{ t: 'bricolage', on: 1 }, { t: 'visseuse', on: 1 }, '+ ajouter']));
const filtres = [
  txt('PIÈCE', { fs: 10.5, fill: C.muted, b: 1 }), chips(['Salon', 'Cuisine', { t: 'Garage', on: 1 }, 'Chambre', 'Cellier', 'Volière']),
  txt('CATÉGORIE', { fs: 10.5, fill: C.muted, b: 1 }), chips([{ t: 'Outillage', on: 1 }, 'Électronique', 'Cuisine', 'Entretien', 'Papiers', 'Oiseaux']),
  txt('ÉTAT', { fs: 10.5, fill: C.muted, b: 1 }), chips(['Stock bas', 'Sous garantie', 'Prêté', 'Sans photo', 'Sans emplacement', 'Périme bientôt']),
];
const filtresBloc = near('TableFilters', stack(filtres, 8));
const RES = [
  ['🔩', 'Vis à bois 4×40 (boîte)', 'Garage › Établi › B-07', '×2', null],
  ['🔩', 'Vis placo 3,5×35', 'Garage › Établi › B-07', '×1', ['bas', 'd']],
  ['🪛', 'Visseuse sans fil 18 V', 'Garage › Armoire › Étagère 1', '×1', ['garantie', 'o']],
  ['🧰', 'Coffret embouts 32 pièces', 'Garage › Établi › B-07', '×1', null],
  ['🔧', 'Tournevis (jeu de 6)', 'Garage › Panneau mural', '×1', null],
];
const q1 = bubble('où sont les piles AA et il en reste combien ?');
const pilesRows = [row({ ico: '🔋', t: 'Piles AA alcalines', sub: 'Salon › Buffet › Tiroir 1', tag: '×2', color: 'd' }), row({ ico: '🔋', t: 'Piles AAA rechargeables', sub: 'Salon › Buffet › Tiroir 1', q: '×4' })];
const a1 = (withRows) => ai('Claude', [
  txt('Il reste 2 piles AA, sous ton seuil de 4. Elles sont dans le Salon › Buffet › tiroir du haut. Il y a aussi 4 piles AAA rechargeables dans le même tiroir.'),
  ...(withRows ? pilesRows : []),
  space(2), btns(['📍 Voir dans la maison', '＋ Liste de courses'], { small: true }),
]);
const q2 = bubble("qu'est-ce que j'ai pour percer du béton ?");
const a2 = ai('Claude', [txt("Le perforateur SDS (Garage › Armoire › Étagère 2) et un jeu de forets béton 5 à 10 mm (Garage › Établi › B-04). Pas de foret de 12 mm dans l'inventaire.")]);
const suggestions = chips(["Qu'est-ce qui est prêté ?", 'Garanties ce mois', 'Contenu de B-12'], { nowrap: true });
const ask = input('Poser une question…', { pre: '✦', muted: true, suf: '🎤  ➤' });
const ficheTags = tags([['Outillage', 'a'], ['bricolage', 'm'], ['batterie', 'm'], ['garantie 4 mois', 'o']]);
const ficheLieu = card('Emplacement', '📍 Voir en 3D', [crumb(['Garage', 'Armoire métallique', 'Étagère 1']), btns(['Déplacer', 'Prêter', 'Sorti / jeté'], { small: true })], { sep: false, gap: 8 });
const ficheId = card(null, null, [grid([qrI(41, 80), kv([['Code', 'OBJ-0412'], ['Quantité', '1'], ['Série', 'GSR18-88213'], ['Marque', 'Bosch']])], { widths: [80], gap: 14 })]);
const ficheDocs = card('Garantie et documents', null, [
  row({ ico: '🧾', t: 'Facture', sub: "achat le 14 avr. 2025 · garantie jusqu'au 14 avr. 2027", chev: 1 }),
  row({ ico: '📄', t: 'Notice.pdf', sub: '2,1 Mo', chev: 1 }),
]);
const ficheHisto = card('Historique', null, [
  row({ t: 'Rendu par Lucas', sub: '2 nov. · rangé dans Étagère 1' }), row({ t: 'Prêté à Lucas', sub: '12 oct.' }), row({ t: 'Ajouté', sub: '20 avr. 2025 · par code-barres' }),
]);
const etages = chips([{ t: 'Rez-de-chaussée', on: 1 }, 'Garage', 'Jardin', 'Volière'], { nowrap: true });
const selection = [
  crumb(['Chambre Matou', 'Armoire', 'Boîte B-12']),
  row({ ico: '📦', t: 'Boîte B-12 « câbles »', sub: 'étagère du haut, à gauche · 14 objets', btn: 'Contenu' }),
  row({ ico: '🗄', t: 'Armoire', sub: '5 boîtes · 62 objets', chev: 1 }),
  row({ ico: '🚪', t: 'Chambre Matou', sub: '4 meubles · 121 objets', chev: 1 }),
];
const qrSeg = seg(['Boîtes et meubles', 'Objets', 'Vierges'], 0);
const qrListe = card('À imprimer', 'Tout cocher', [
  row({ chk: 'on', t: 'B-12 « câbles »', sub: 'Chambre Matou › Armoire', tag: 'jamais imprimée', color: 'o' }),
  row({ chk: 'on', t: 'B-13 « déco Noël »', sub: 'Garage › Mezzanine', tag: 'jamais imprimée', color: 'o' }),
  row({ chk: 'on', t: 'Étagère 2', sub: 'Cellier' }),
  row({ chk: '', t: 'B-07 « visserie »', sub: 'Garage › Établi', q: 'imprimée' }),
  row({ t: "＋ Créer 10 boîtes d'avance (B-14 à B-23)", fill: C.accent }),
]);
const qrFormat = grid([field('Format', 'A4 · 3 × 8', { suf: '▾' }), field('Contenu', 'QR + nom + lieu', { suf: '▾' })]);
const LABELS = [[12, 'B-12', 'câbles'], [13, 'B-13', 'déco Noël'], [2, 'Étagère 2', 'Cellier'], [14, 'B-14', 'vide'], [15, 'B-15', 'vide'], [16, 'B-16', 'vide']];
const arbre = card(null, null, [
  row({ caret: '▸', t: '🚪 Salon', q: '184' }), row({ caret: '▸', t: '🚪 Cuisine', q: '312' }), row({ caret: '▾', t: '🚪 Garage', q: '406' }),
  row({ indent: 20, caret: '▾', t: '🗄 Établi', q: '88' }),
  row({ indent: 40, caret: '', t: '📦 B-04 « forets »', q: '17' }), row({ indent: 40, caret: '', t: '📦 B-07 « visserie »', q: '31', sel: 1 }), row({ indent: 40, caret: '', t: 'Tiroir gauche', q: '40' }),
  row({ indent: 20, caret: '▸', t: '🗄 Armoire métallique', q: '142' }), row({ indent: 20, caret: '▸', t: 'Panneau mural', q: '36' }), row({ indent: 20, caret: '▸', t: 'Mezzanine', q: '140' }),
  row({ caret: '▸', t: '🚪 Chambre Matou', q: '121' }), row({ caret: '▸', t: '🐦 Volière', q: '44' }),
  row({ caret: '', t: 'Sans emplacement', fill: C.orange, tag: '12', color: 'o' }),
]);
const boiteTete = card(null, null, [grid([qrI(12, 72), stack([crumb(['Chambre Matou', 'Armoire']), space(4), btns(['📍 3D', '🖨 QR', 'Déplacer'], { small: true })], 4)], { widths: [72], gap: 12 })]);
const boiteListe = card(null, null, [
  row({ chk: 'on', ico: '🔌', t: 'Câble HDMI 2 m', sub: '×3' }), row({ chk: 'on', ico: '🔌', t: 'Câble USB-C 1 m', sub: '×5' }),
  row({ chk: 'no', ico: '🔋', t: 'Chargeur 65 W', sub: 'manquant · vu le 3 sept.' }),
  row({ chk: '', ico: '🌐', t: 'Câble RJ45 5 m', sub: '×2' }), row({ chk: '', ico: '🎧', t: 'Adaptateur jack', sub: '×1' }),
]);
const sGaranties = card('Garanties et dates', null, [
  row({ ico: '🧹', t: 'Aspirateur Dyson', sub: "garantie jusqu'au 19 déc.", tag: '12 j', color: 'o' }),
  row({ ico: '🧯', t: 'Extincteur', sub: 'à contrôler avant janv. 2027', tag: '1 mois', color: 'o' }),
  row({ ico: '💊', t: 'Doliprane 1000', sub: 'périmé depuis nov.', tag: 'périmé', color: 'd' }),
]);
const sStock = card('Stock bas', 'Liste de courses (4)', [
  row({ ico: '🔋', t: 'Piles AA', sub: 'reste 2 · seuil 4', btn: '＋ liste' }),
  row({ ico: '🌾', t: 'Graines perruches 5 kg', sub: 'reste 1 · seuil 2', btn: '＋ liste' }),
  row({ ico: '💡', t: 'Ampoule E27', sub: 'reste 0 · seuil 2', tag: '0', color: 'd' }),
]);
const sPrets = card('Prêts en cours', null, [
  row({ ico: '🪜', t: 'Escabeau', sub: 'Lucas · depuis le 16 nov.', btn: 'Rendu' }),
  row({ ico: '📚', t: 'Livre « Dune »', sub: 'Maman · depuis le 2 août', btn: 'Rendu' }),
]);

// --- Écrans ------------------------------------------------------------------
const mobile = {
  '01-accueil': phone({ bar: { t: 'Inventaire', small: 'maison', icons: ['🔔'] }, tab: 'accueil', items: [
    input('Chercher un objet, une boîte…', { pre: '🔍', muted: true, tag: 'Claude' }),
    stats([['1 248', 'objets'], ['63', 'boîtes, meubles'], ['9', 'pièces']]), aFaire, parPiece, derniers] }),
  '02-scanner': phone({ bar: { t: 'Scanner', back: 1, icons: ['⚡', '🖼'] }, tab: 'scanner', items: [modes, cam(330), codeLu, btns(['Saisie à la main', { t: 'Continuer', p: 1 }])] }),
  '03-ajouter': phone({ bar: { t: 'Nouvel objet', back: 1, right: 'EAN 3017620422003' }, tab: 'scanner', items: [
    grid([hero('🧰', 112, '📷 photo'), stack([field('Nom', 'Coffret embouts 32 pièces'), field('Marque', 'Bosch')], 0)], { widths: [100] }),
    fEmplacement, grid([field('Quantité', '−        1        +'), field('Catégorie', 'Outillage', { suf: '▾' })]), fEtiquettes, facultatif, aiAjout,
    btns(['Enregistrer + suivant', { t: 'Enregistrer', p: 1 }])] }),
  '04-recherche': phone({ bar: { t: 'Recherche', icons: ['⇅', '▦'] }, tab: 'recherche', items: [
    input('vis', { pre: '🔍', suf: '✕' }),
    chips([{ t: 'Garage ✕', on: 1 }, { t: 'Outillage ✕', on: 1 }, 'Pièce ▾', 'Étiquette ▾', 'État ▾'], { nowrap: true }),
    txt('23 objets · triés par nom', { fs: 12, fill: C.muted }),
    card(null, null, RES.map(([ico, t, sub, q, tg]) => row({ ico, t, sub, ...(tg ? { tag: tg[0], color: tg[1] } : { q }) }))), space(330)],
  sheet: [filtresBloc, space(2), btns(['Effacer', { t: 'Voir 23 objets', p: 1 }])] }),
  '05-recherche-claude': phone({ bar: { t: 'Demander à Claude', back: 1, tag: '✦ Claude' }, tab: 'recherche', items: [q1, a1(true), q2, a2, space(20), suggestions, ask] }),
  '06-fiche-objet': phone({ bar: { t: 'Visseuse sans fil 18 V', back: 1, icons: ['✎'] }, tab: 'recherche', items: [hero('🪛', 130, '1 / 3 photos'), ficheTags, ficheLieu, ficheId, ficheDocs, ficheHisto] }),
  '07-maison-3d': phone({ bar: { t: 'Où est-ce ?', back: 1, icons: ['⟲', '◫'] }, tab: 'maison', items: [
    input('Boîte B-12 « câbles »', { pre: '📍', suf: '✕' }), card(null, null, [house(0.98), etages], { sep: false, gap: 8 }), card(null, null, selection)] }),
  '08-etiquettes-qr': phone({ bar: { t: 'Étiquettes QR', back: 1, right: '3 choisies' }, tab: 'plus', items: [qrSeg, qrListe, qrFormat, labeled('Aperçu', a4(LABELS, 2)), btns(['PDF', { t: '🖨 Imprimer', p: 1 }])] }),
  '09-emplacements': phone({ bar: { t: 'Emplacements', back: 1, icons: ['＋'] }, tab: 'plus', items: [input('Filtrer…', { pre: '🔍', muted: true }), arbre, btns(['＋ Meuble', '＋ Boîte', 'Placer en 3D'])] }),
  '10-contenu-boite': phone({ bar: { t: 'B-12 « câbles »', back: 1, icons: ['✎'] }, tab: 'scanner', items: [boiteTete, seg(['Contenu', 'Vérifier'], 1), progress('9 / 14 pointés · 1 manquant', 0.64), boiteListe, btns(['＋ Ajouter dedans', { t: 'Terminer', p: 1 }])] }),
  '11-suivi': phone({ bar: { t: 'Suivi', back: 1, icons: ['⚙'] }, tab: 'accueil', items: [seg(['Tout · 9', 'Garanties', 'Stock', 'Prêts'], 0), sGaranties, sStock, sPrets] }),
  '12-plus': phone({ bar: { t: 'Plus' }, tab: 'plus', items: [
    card('Organiser', null, [row({ ico: '▦', t: 'Étiquettes QR', sub: 'générer et imprimer', chev: 1 }), row({ ico: '🗂', t: 'Emplacements', sub: 'pièces, meubles, boîtes', chev: 1 }), row({ ico: '🏷', t: 'Catégories et étiquettes', sub: '14 catégories · 52 étiquettes', chev: 1 })]),
    card('Listes', null, [row({ ico: '🔔', t: 'Suivi', sub: 'garanties, stock, prêts', tag: '9', color: 'd' }), row({ ico: '🛒', t: 'Liste de courses', sub: '4 articles', chev: 1 }), row({ ico: '🧳', t: 'Listes à thème', sub: 'valise, camping, trousse de secours', chev: 1 }), row({ ico: '🕓', t: 'Journal', sub: 'ajouts, déplacements, sorties', chev: 1 })]),
    card('Données', null, [row({ ico: '⬇', t: 'Exporter', sub: "tableur, PDF pour l'assurance (avec photos)", chev: 1 }), row({ ico: '⬆', t: 'Importer', sub: "tableur, photos d'une étagère", chev: 1 }), row({ ico: '🧹', t: 'À compléter', sub: '12 sans emplacement · 38 sans photo · 3 doublons', chev: 1 })])] }),
};

const desktop = {
  '01-accueil': desk({ nav: 'accueil', title: 'Accueil', sub: '1 248 objets dans 9 pièces', cols: [
    { items: [stats([['1 248', 'objets'], ['63', 'boîtes et meubles'], ['9', 'pièces'], ['12', 'sans emplacement']]), grid([derniers, parPiece], { gap: 14 }), card('Maison', 'Ouvrir la vue 3D', [house(1.25)])] },
    { w: 360, items: [aFaire, sStock, sPrets] }] }),
  '02-scanner': desk({ nav: 'scanner', title: 'Scanner', sub: 'webcam, douchette USB ou téléphone', cols: [
    { w: 440, items: [modes, cam(380), codeLu] },
    { items: [
      card('Scannés dans cette session', '4 objets', [
        row({ ico: '🧰', t: 'Coffret embouts 32 pièces', sub: 'à compléter · Garage › Établi › B-07', tag: 'nouveau', color: 'g' }),
        row({ ico: '🔩', t: 'Vis placo 3,5×35', sub: 'déjà dans l\'inventaire · quantité +1', q: '×2' }),
        row({ ico: '🔩', t: 'Vis à bois 4×40 (boîte)', sub: 'déjà dans l\'inventaire · quantité +1', q: '×3' }),
        row({ ico: '❓', t: 'Code inconnu 4006381333931', sub: 'aucun produit trouvé · à saisir à la main', tag: 'à saisir', color: 'o' }),
      ]),
      card('Autres façons', null, [
        row({ ico: '⌨', t: 'Douchette USB ou saisie du code', sub: 'le code tapé ou lu arrive dans le champ de recherche', chev: 1 }),
        row({ ico: '📱', t: 'Continuer sur le téléphone', sub: 'ouvrir cette session sur le mobile avec un QR code', chev: 1 }),
        row({ ico: '✎', t: 'Saisie à la main', sub: 'objet sans code-barres', chev: 1 }),
      ]),
      grid([space(1), btns(['Tout annuler', { t: 'Continuer', p: 1 }])], { widths: [null, 280] })] }] }),
  '03-ajouter': desk({ nav: 'scanner', title: 'Nouvel objet', sub: 'EAN 3017620422003', crumbs: ['Scanner', 'Nouvel objet'], cols: [
    { items: [card(null, null, [
      grid([hero('🧰', 168, '📷 photo'), stack([field('Nom', 'Coffret embouts 32 pièces'), field('Marque', 'Bosch'), field('Catégorie', 'Outillage', { suf: '▾' })], 0)], { widths: [168], gap: 16 }),
      grid([fEmplacement, field('Quantité', '−        1        +')], { widths: [null, 160], gap: 16 }), fEtiquettes], { sep: false, gap: 12, pad: 18 }),
      grid([space(1), btns(['Annuler', 'Enregistrer + suivant', { t: 'Enregistrer', p: 1 }])], { widths: [null, 460] })] },
    { w: 380, items: [aiAjout, facultatif] }] }),
  '04-recherche': desk({ nav: 'recherche', title: 'Recherche', sub: '23 objets · triés par nom', actions: ['⇅ Trier', '▦ Grille', '⬇ Exporter'], cols: [
    { w: 250, items: [card('Filtres', 'Effacer', [filtresBloc])] },
    { items: [input('vis', { pre: '🔍', suf: '✕' }), chips([{ t: 'Garage ✕', on: 1 }, { t: 'Outillage ✕', on: 1 }]),
      card(null, null, [table([{ t: 'Objet' }, { t: 'Catégorie', w: 110 }, { t: 'Qté', w: 60 }, { t: 'État', w: 90 }, { t: 'Ajouté', w: 90 }],
        RES.map(([ico, t, sub, q, tg], i) => ({ sel: i === 2, c: [{ ico, t, sub }, 'Outillage', q, tg ? { tag: tg[0], color: tg[1] } : null, ['3 nov.', '3 nov.', '20 avr.', 'hier', '12 mars'][i]] })))], { pad: 16 })] }] }),
  '05-recherche-claude': desk({ nav: 'recherche', title: 'Demander à Claude', crumbs: ['Recherche', 'Claude'], cols: [
    { items: [card(null, null, [q1, a1(false), q2, a2, space(40), suggestions, ask], { sep: false, gap: 12, pad: 18 })] },
    { w: 380, items: [card('Objets cités', null, pilesRows), card('Dans la maison', 'Ouvrir la vue 3D', [house(1.02)])] }] }),
  '06-fiche-objet': desk({ nav: 'recherche', title: 'Visseuse sans fil 18 V', crumbs: ['Recherche', 'Outillage', 'Visseuse sans fil 18 V'], actions: ['✎ Modifier', '🖨 QR', '⋯'], cols: [
    { w: 420, items: [hero('🪛', 240, '1 / 3 photos'), ficheTags, ficheId] },
    { items: [ficheLieu, ficheDocs, ficheHisto] }] }),
  '07-maison-3d': desk({ nav: 'maison', title: 'Maison 3D', sub: 'Boîte B-12 « câbles »', cols: [
    { items: [card(null, null, [etages, house(1.9)], { sep: false, gap: 14, pad: 16 })] },
    { w: 360, items: [input('Boîte B-12 « câbles »', { pre: '📍', suf: '✕' }), card('Sélection', null, selection),
      card('Contenu de B-12', '14 objets', [row({ ico: '🔌', t: 'Câble HDMI 2 m', q: '×3' }), row({ ico: '🔌', t: 'Câble USB-C 1 m', q: '×5' }), row({ ico: '🌐', t: 'Câble RJ45 5 m', q: '×2' }), row({ t: 'Voir les 11 autres', fill: C.accent })])] }] }),
  '08-etiquettes-qr': desk({ nav: 'qr', title: 'Étiquettes QR', sub: '3 choisies', cols: [
    { items: [qrSeg, qrListe] },
    { w: 460, items: [card('Planche', null, [qrFormat, labeled('Aperçu', a4([...LABELS, [17, 'B-17', 'vide'], [18, 'B-18', 'vide'], [19, 'B-19', 'vide']], 3)), btns(['PDF', { t: '🖨 Imprimer', p: 1 }])], { sep: false, gap: 12, pad: 16 })] }] }),
  '09-emplacements': desk({ nav: 'lieux', title: 'Emplacements', sub: '9 pièces · 63 boîtes et meubles', actions: ['＋ Meuble', '＋ Boîte'], cols: [
    { w: 380, items: [input('Filtrer…', { pre: '🔍', muted: true }), arbre] },
    { items: [
      card(null, null, [grid([qrI(7, 72), stack([txt('B-07 « visserie »', { fs: 16, b: 1 }), crumb(['Garage', 'Établi']), btns(['📍 Placer en 3D', '🖨 QR', 'Déplacer', 'Renommer'], { small: true })], 6)], { widths: [72], gap: 14 })], { pad: 16 }),
      card('Contenu', '31 objets', [table([{ t: 'Objet' }, { t: 'Qté', w: 60 }, { t: 'État', w: 90 }, { t: 'Vérifié', w: 90 }], [
        { c: [{ ico: '🔩', t: 'Vis à bois 4×40 (boîte)', sub: 'Outillage' }, '×2', null, '3 nov.'] },
        { c: [{ ico: '🔩', t: 'Vis placo 3,5×35', sub: 'Outillage' }, '×1', { tag: 'bas', color: 'd' }, '3 nov.'] },
        { c: [{ ico: '🧰', t: 'Coffret embouts 32 pièces', sub: 'Outillage' }, '×1', null, 'hier'] },
        { c: [{ ico: '🔩', t: 'Chevilles 6 mm (sachet)', sub: 'Outillage' }, '×4', null, '3 nov.'] },
      ])], { pad: 16 })] }] }),
  '10-contenu-boite': desk({ nav: 'lieux', title: 'B-12 « câbles »', crumbs: ['Emplacements', 'Chambre Matou', 'Armoire', 'B-12'], actions: ['✎ Modifier'], cols: [
    { w: 380, items: [boiteTete, seg(['Contenu', 'Vérifier'], 1), card(null, null, [progress('9 / 14 pointés · 1 manquant', 0.64)]), card('Dans la maison', null, [house(1.02)])] },
    { items: [boiteListe, grid([space(1), btns(['＋ Ajouter dedans', { t: 'Terminer', p: 1 }])], { widths: [null, 320] })] }] }),
  '11-suivi': desk({ nav: 'suivi', title: 'Suivi', sub: '9 objets demandent une action', actions: ['⚙ Seuils et rappels'], cols: [
    { items: [sGaranties] }, { items: [sStock, card('Liste de courses', '4 articles', [row({ chk: '', t: 'Piles AA', q: '×8' }), row({ chk: '', t: 'Ampoule E27', q: '×2' }), row({ chk: 'on', t: 'Graines perruches 5 kg', q: '×1' })])] }, { items: [sPrets] }] }),
};

for (const [dir, set] of [['mobile', mobile], ['desktop', desktop]]) {
  mkdirSync(join(OUT, dir), { recursive: true });
  for (const [name, svg] of Object.entries(set)) {
    writeFileSync(join(OUT, dir, `${name}.svg`), svg);
    console.log(dir, name, svg.match(/viewBox="0 0 (\d+ \d+)"/)[1]);
  }
}

// --- Page qui regroupe toutes les maquettes ------------------------------------
const TITLES = {
  '01-accueil': 'Accueil', '02-scanner': 'Scanner', '03-ajouter': 'Ajouter un objet', '04-recherche': 'Recherche et filtres',
  '05-recherche-claude': 'Recherche avec Claude', '06-fiche-objet': "Fiche d'un objet", '07-maison-3d': 'Maison 3D', '08-etiquettes-qr': 'Générer des QR codes',
  '09-emplacements': 'Emplacements', '10-contenu-boite': "Contenu d'une boîte", '11-suivi': 'Suivi : garanties, stock, prêts', '12-plus': 'Plus',
};
const shot = (dir, name) => `<a class="${dir}" href="${dir}/${name}.svg" title="${TITLES[name]} : ouvrir le SVG seul">${(dir === 'mobile' ? mobile : desktop)[name]}</a>`;
const sections = Object.keys(mobile).map((name, i) => `<section id="${name}">
<h2><b>${i + 1}</b>${TITLES[name]}</h2>
<div class="pair">${shot('mobile', name)}${desktop[name] ? shot('desktop', name) : '<p class="desktop none">Sur ordinateur, le menu de gauche remplace cet écran.</p>'}</div>
</section>`).join('\n');
writeFileSync(join(OUT, 'index.html'), `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Inventaire – maquettes</title>
<style>
body{margin:0;font:14px/1.4 ${FONT};background:${C.page};color:${C.text}}
header{position:sticky;top:0;z-index:2;background:${C.card};border-bottom:1px solid ${C.line};padding:10px 20px;display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap}
h1{font-size:16px;margin:0}
nav{display:flex;gap:6px;flex-wrap:wrap;flex:1}
nav a,button{border:1px solid ${C.line};border-radius:999px;padding:3px 10px;font:inherit;font-size:12px;background:${C.card};color:inherit;text-decoration:none;cursor:pointer}
nav a:hover{border-color:${C.accent};color:${C.accent}}
button.on{background:${C.accent};border-color:${C.accent};color:#fff}
section{padding:22px 20px 6px;scroll-margin-top:90px}
h2{font-size:16px;margin:0 0 10px}
h2 b{color:${C.accent};margin-right:8px}
.pair{display:flex;gap:20px;align-items:flex-start}
.pair a{display:block;border-radius:14px;overflow:hidden;box-shadow:0 4px 16px #0002;line-height:0;background:${C.bg}}
.mobile{flex:0 0 360px}
.desktop{flex:1 1 0;min-width:0;max-width:1280px}
.pair svg{width:100%;height:auto;display:block}
body.hl .hl{display:inline}
#hl.on{background:${RED};border-color:${RED};color:#fff}
#legend{display:none;flex-basis:100%;margin:0;font-size:12.5px;color:${C.muted}}
#legend b{color:${RED}}
#legend b.near{color:${ORANGE}}
body.hl #legend{display:block}
.none{color:${C.muted};align-self:center}
body[data-show=mobile] .desktop,body[data-show=desktop] .mobile{display:none}
body[data-show=mobile] main{display:flex;flex-wrap:wrap}
@media (max-width:900px){.pair{flex-direction:column}.mobile{flex:none;width:min(360px,100%)}.desktop{flex:none;width:100%}}
</style>
</head>
<body data-show="all">
<header>
<h1>Inventaire – maquettes</h1>
<nav>${Object.keys(mobile).map((name, i) => `<a href="#${name}">${i + 1} · ${TITLES[name]}</a>`).join('')}</nav>
<span><button data-show="all" class="on">Les deux</button> <button data-show="mobile">Téléphone</button> <button data-show="desktop">Ordinateur</button></span>
<button id="hl">▢ Composants existants</button>
<p id="legend"><b>Rouge plein : déjà dans @house/ui (Storybook)</b>, utilisable tel quel : Button, Tabs, Totals, SpecList, DataTable, Checkbox, Select, SectionTitle, TopBar.<br>
<b class="near">Orange pointillé « ≈ » : fait presque le travail</b>, à adapter : Collapsible (carte à titre, mais repliable), ValueChips (pastilles, mais sans clic ni état choisi), KeyForm (champ de texte, mais propre à la clé), TableFilters (filtres, mais en listes et non en pastilles), SnapshotImage (photo), PageHeader (titre de page), onglets de TopBar (menu : barre du haut dès 1024 px, pas d'onglets en bas ni de colonne), AiChat et House3D (dans la WebApp, pas dans @house/ui : à déplacer ou à copier).<br>
<b style="color:inherit">Sans repère : à créer</b> : ligne de liste, étiquette de couleur, barre de progression, QR code, planche d'étiquettes, cadre du scanner.</p>
</header>
<main>
${sections}
</main>
<script>
const shows = document.querySelectorAll('button[data-show]');
shows.forEach((b) => { b.onclick = () => {
  document.body.dataset.show = b.dataset.show;
  shows.forEach((o) => o.classList.toggle('on', o === b));
}; });
const hlBtn = document.getElementById('hl');
hlBtn.onclick = () => { hlBtn.classList.toggle('on', document.body.classList.toggle('hl')); };
</script>
</body>
</html>
`);
console.log('index.html');
