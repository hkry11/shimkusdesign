// Makes a line-art GIF's background transparent and keeps a white band around the
// drawing, so it reads on dark pages like the home illustration. Gaps in the drawing up
// to twice the close radius are filled; the bottom edge counts as open (cut-off figure).
// Usage: node tools/gif-outline.cjs frames.json out.gif preview-prefix [outlinePx] [closePx]
// The About peek GIF: EDGE=1, outline 6, close 16.
const fs = require('fs');
const { PNG } = require('pngjs');
const [,, inp, out, prev, rArg] = process.argv;
const R = +(rArg || 6);
const frames = JSON.parse(fs.readFileSync(inp, 'utf8'));
let W = frames[0].w, H = frames[0].h;

function dilate(mask, r) {
  // Euclidean disk dilation via offsets.
  const offs = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + r) offs.push([dx, dy]);
  const outm = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!mask[y * W + x]) continue;
    for (const [dx, dy] of offs) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H) outm[ny * W + nx] = 1;
    }
  }
  return outm;
}

// Line-ends that should sit still: each frame's lowest ink pixel (rightmost on that row)
// is its "tip". Frames are shifted so their tips coincide, which pins the tip to one
// pixel when the drawing is placed against a corner.
function isInk(d, i) { return 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2] < 160; }
function tipOf(d) {
  let ty = -1, tx = -1;
  for (let i = 0; i < W * H; i++) if (isInk(d, i)) {
    const x = i % W, y = (i / W) | 0;
    if (y > ty || (y === ty && x > tx)) { ty = y; tx = x; }
  }
  return [tx, ty];
}
const decoded = frames.map((f) => Buffer.from(f.rgba, 'base64'));
const tips = decoded.map(tipOf);
const ref = tips.reduce((a, t) => (t[1] > a[1] ? t : a));
const shifted = decoded.map((d, k) => {
  const dx = ref[0] - tips[k][0], dy = ref[1] - tips[k][1];
  if (!dx && !dy) return d;
  const o = Buffer.alloc(d.length, 255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = x - dx, sy = y - dy;
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    d.copy(o, (y * W + x) * 4, (sy * W + sx) * 4, (sy * W + sx) * 4 + 4);
  }
  return o;
});
console.log('tips', tips.map((t) => t.join(',')).join(' '), '-> pinned at', ref.join(','));

const processed = frames.map((f, k) => {
  const d = shifted[k];
  const ink = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const l = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    ink[i] = l < 160 ? 1 : 0;
  }
  const CLOSE = +(process.argv[6] || 20);
  const grown = dilate(ink, CLOSE);
  const inv = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0;
    inv[i] = grown[i] && x > 0 && x < W - 1 && y > 0 ? 0 : 1;
  }
  const shrunk = dilate(inv, CLOSE);
  const wall = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) wall[i] = ink[i] || !shrunk[i] ? 1 : 0;
  // EDGE=1: the column of the tip is the edge of whatever the drawing is placed
  // against, so pockets between that edge and the drawing are filled in.
  const edgeCol = process.env.EDGE ? ref[0] : -1;
  if (edgeCol >= 0) for (let y = 0; y < H; y++) wall[y * W + edgeCol] = 1;
  const outside = new Uint8Array(W * H);
  const stack = [];
  const seed = (x, y) => { const i = y * W + x; if (!wall[i] && !outside[i]) { outside[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) seed(x, 0);
  for (let y = 0; y < H; y++) { seed(0, y); seed(W - 1, y); }
  while (stack.length) {
    const i = stack.pop(); const x = i % W, y = (i / W) | 0;
    if (x > 0) seed(x - 1, y); if (x < W - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1); if (y < H - 1) seed(x, y + 1);
  }
  if (edgeCol > 0) for (let y = 0; y < H; y++) { const i = y * W + edgeCol; if (!ink[i] && outside[i - 1]) outside[i] = 1; }
  const ring = dilate(ink, R);
  const idx = new Uint8Array(W * H); // 0 transparent, 1 black, 2 white
  for (let i = 0; i < W * H; i++) idx[i] = ink[i] ? 1 : (outside[i] && !ring[i]) ? 0 : 2;
  return { idx, ink, delay: Math.round(f.dur / 10000) };
});

// Crop to the drawing: the white band on the top and sides, and the lowest line at the
// bottom, so the cut-off edge lands exactly on whatever it is placed against.
{
  let x0 = W, x1 = -1, y0 = H, y1 = -1, inkBottom = -1;
  for (const p of processed) for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0;
    if (p.ink[i]) inkBottom = Math.max(inkBottom, y);
    if (p.idx[i]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  y1 = Math.min(y1, inkBottom);
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1;
  for (const p of processed) {
    const c = new Uint8Array(nw * nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) c[y * nw + x] = p.idx[(y + y0) * W + x + x0];
    p.idx = c;
  }
  console.log('crop', x0, y0, nw + 'x' + nh);
  // Right edge of the tip pixel as a share of the width: place the GIF so this point
  // is on the corner (left = 100% - width * anchor).
  console.log('anchor', ((ref[0] - x0 + 1) / nw).toFixed(5), 'tip on bottom row:', ref[1] === y1);
  W = nw; H = nh;
}

// GIF encoder.
const bytes = [];
const u8 = (v) => bytes.push(v & 255);
const u16 = (v) => { u8(v); u8(v >> 8); };
const str = (s) => { for (const c of s) u8(c.charCodeAt(0)); };
function lzw(indices, min) {
  const outb = []; let cur = 0, nbits = 0;
  const emit = (code, size) => { cur |= code << nbits; nbits += size; while (nbits >= 8) { outb.push(cur & 255); cur >>>= 8; nbits -= 8; } };
  const clear = 1 << min, eoi = clear + 1;
  let size = min + 1, next = eoi + 1, table = new Map();
  emit(clear, size);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], key = prefix * 256 + k;
    const hit = table.get(key);
    if (hit !== undefined) { prefix = hit; continue; }
    emit(prefix, size);
    if (next === 4096) { emit(clear, size); size = min + 1; next = eoi + 1; table = new Map(); }
    else { if (next >= (1 << size)) size++; table.set(key, next++); }
    prefix = k;
  }
  emit(prefix, size); emit(eoi, size);
  if (nbits > 0) outb.push(cur & 255);
  return outb;
}
str('GIF89a'); u16(W); u16(H);
u8(0x80 | 0x01); u8(0); u8(0); // global table, 4 colors
[[0, 0, 0], [0, 0, 0], [255, 255, 255], [255, 255, 255]].forEach((c) => c.forEach(u8));
u8(0x21); u8(0xff); u8(11); str('NETSCAPE2.0'); u8(3); u8(1); u16(0); u8(0);
for (const p of processed) {
  u8(0x21); u8(0xf9); u8(4); u8((2 << 2) | 1); u16(p.delay); u8(0); u8(0);
  u8(0x2c); u16(0); u16(0); u16(W); u16(H); u8(0);
  u8(2);
  const data = lzw(p.idx, 2);
  for (let i = 0; i < data.length; i += 255) { const ch = data.slice(i, i + 255); u8(ch.length); ch.forEach(u8); }
  u8(0);
}
u8(0x3b);
fs.writeFileSync(out, Buffer.from(bytes));

// Previews on light and dark backgrounds.
for (const [name, bg] of [['light', [250, 250, 250]], ['dark', [17, 17, 17]]]) {
  const png = new PNG({ width: W, height: H });
  const p = processed[+(process.env.F || 0)].idx;
  for (let i = 0; i < W * H; i++) {
    const c = p[i] === 1 ? [0, 0, 0] : p[i] === 2 ? [255, 255, 255] : bg;
    png.data[i * 4] = c[0]; png.data[i * 4 + 1] = c[1]; png.data[i * 4 + 2] = c[2]; png.data[i * 4 + 3] = 255;
  }
  fs.writeFileSync(prev + '-' + name + '.png', PNG.sync.write(png));
}
console.log('wrote', out, bytes.length, 'bytes; delays', processed.map((p) => p.delay).join(','));
