// The World in One Page — Sunday 6 December 2026.
//
// A newspaper front page drawn entirely in code (Node 22, standard library
// only) from news.json, and written as a PNG to /output/entry.png.
// Text is drawn from bitmap glyphs rendered from DejaVu Sans (see
// font-data.ts); the PNG is encoded here with node:zlib. No network, no
// randomness, no clock: the same news.json always writes the same bytes.
//
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';
import { FONT_REGULAR, FONT_BOLD } from './font-data.ts';

const W = 1024;
const H = 1024;

// ---- colours ----
const PAPER = [247, 242, 231] as const;
const INK = [20, 20, 20] as const;
const MUTED = [96, 90, 80] as const;
const RED = [163, 22, 33] as const;
const BLUE = [31, 78, 121] as const;
const SKY = [198, 214, 228] as const;
const RULE = [170, 163, 148] as const;
const CARD = [255, 253, 247] as const;
const GREEN = [34, 120, 66] as const;
const ORANGE = [214, 110, 44] as const;

type RGB = readonly [number, number, number];

// ---- canvas ----
const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0]; px[i * 3 + 1] = PAPER[1]; px[i * 3 + 2] = PAPER[2];
}
function setPix(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
}
function blend(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  if (a > 1) a = 1;
  const o = (y * W + x) * 3;
  px[o] = Math.round(c[0] * a + px[o] * (1 - a));
  px[o + 1] = Math.round(c[1] * a + px[o + 1] * (1 - a));
  px[o + 2] = Math.round(c[2] * a + px[o + 2] * (1 - a));
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.floor(x)); const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w)); const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) setPix(xx, yy, c);
}
function hline(x: number, y: number, w: number, t: number, c: RGB): void { rect(x, y, w, t, c); }
function circle(cx: number, cy: number, r: number, c: RGB, alpha = 1): void {
  const x0 = Math.floor(cx - r); const x1 = Math.ceil(cx + r);
  const y0 = Math.floor(cy - r); const y1 = Math.ceil(cy + r);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx; const dy = y + 0.5 - cy;
    if (dx * dx + dy * dy <= r * r) blend(x, y, c, alpha);
  }
}
function line(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  const dx = x1 - x0; const dy = y1 - y0;
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
  for (let i = 0; i <= steps; i++) {
    const x = x0 + (dx * i) / steps; const y = y0 + (dy * i) / steps;
    circle(x, y, t / 2, c);
  }
}
function poly(points: Array<readonly [number, number]>, c: RGB): void {
  // Filled polygon by scanline.
  let minY = Infinity; let maxY = -Infinity;
  for (const [, y] of points) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i]!;
      const [bx, by] = points[(i + 1) % points.length]!;
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]!); x <= Math.floor(xs[k + 1]!); x++) setPix(x, y, c);
    }
  }
}

// ---- font ----
interface Glyph { adv: number; x0: number; y0: number; w: number; h: number; data: Buffer; }
interface Font { size: number; ascent: number; descent: number; glyphs: Map<string, Glyph>; }
function loadFont(b64: string): Font {
  const raw = JSON.parse(Buffer.from(b64, 'base64').toString('utf8')) as {
    size: number; ascent: number; descent: number;
    glyphs: Record<string, [number, number, number, number, number, string]>;
  };
  const glyphs = new Map<string, Glyph>();
  for (const [ch, g] of Object.entries(raw.glyphs)) {
    glyphs.set(ch, { adv: g[0], x0: g[1], y0: g[2], w: g[3], h: g[4], data: Buffer.from(g[5], 'base64') });
  }
  return { size: raw.size, ascent: raw.ascent, descent: raw.descent, glyphs };
}
const REG = loadFont(FONT_REGULAR);
const BOLD = loadFont(FONT_BOLD);

function textWidth(text: string, size: number, bold: boolean): number {
  const f = bold ? BOLD : REG;
  const k = size / f.size;
  let w = 0;
  for (const ch of text) {
    const g = f.glyphs.get(ch);
    w += (g ? g.adv : f.size * 0.5) * k;
  }
  return w;
}
function drawGlyph(f: Font, ch: string, x: number, baseline: number, size: number, color: RGB): number {
  const g = f.glyphs.get(ch);
  const k = size / f.size;
  if (!g) return f.size * 0.5 * k;
  if (g.w === 0 || g.h === 0) return g.adv * k;
  const dw = g.w * k; const dh = g.h * k;
  const dx0 = x + g.x0 * k;
  const dy0 = baseline - f.ascent * k + g.y0 * k;
  const ix0 = Math.floor(dx0); const iy0 = Math.floor(dy0);
  const ix1 = Math.ceil(dx0 + dw); const iy1 = Math.ceil(dy0 + dh);
  for (let y = iy0; y < iy1; y++) {
    for (let x = ix0; x < ix1; x++) {
      // Bilinear sample of the source bitmap.
      const sx = ((x + 0.5 - dx0) / k) - 0.5;
      const sy = ((y + 0.5 - dy0) / k) - 0.5;
      const xA = Math.floor(sx); const yA = Math.floor(sy);
      const fx = sx - xA; const fy = sy - yA;
      let v = 0;
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 2; i++) {
          const gx = xA + i; const gy = yA + j;
          if (gx >= 0 && gy >= 0 && gx < g.w && gy < g.h) {
            const wgt = (i === 0 ? 1 - fx : fx) * (j === 0 ? 1 - fy : fy);
            v += g.data[gy * g.w + gx]! * wgt;
          }
        }
      }
      if (v > 8) blend(x, y, color, v / 255);
    }
  }
  return g.adv * k;
}
function drawText(text: string, x: number, baseline: number, size: number, color: RGB, bold = false): number {
  const f = bold ? BOLD : REG;
  let cx = x;
  for (const ch of text) cx += drawGlyph(f, ch, cx, baseline, size, color);
  return cx;
}
function wrapText(text: string, maxW: number, size: number, bold = false): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (textWidth(t, size, bold) <= maxW || !cur) cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawPara(text: string, x: number, y: number, maxW: number, size: number, color: RGB, bold = false, leading?: number): number {
  const lh = leading ?? Math.round(size * 1.28);
  const lines = wrapText(text, maxW, size, bold);
  let cy = y;
  for (const ln of lines) { drawText(ln, x, cy + size, size, color, bold); cy += lh; }
  return cy;
}
function drawCentered(text: string, cx: number, baseline: number, size: number, color: RGB, bold = false): void {
  drawText(text, cx - textWidth(text, size, bold) / 2, baseline, size, color, bold);
}

// ---- illustrations (drawn with code) ----
function artGaza(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  circle(x + w * 0.78, y + h * 0.22, 26, [240, 200, 120]);
  // skyline
  const base = y + h;
  const buildings: Array<[number, number, number]> = [[0, 0.42, 0.16], [0.15, 0.6, 0.13], [0.28, 0.38, 0.15], [0.43, 0.55, 0.14], [0.57, 0.34, 0.16], [0.72, 0.5, 0.13], [0.85, 0.44, 0.15]];
  for (const [fx, fh, fw] of buildings) {
    rect(x + w * fx, base - h * fh, w * fw, h * fh, [52, 54, 60]);
  }
  // lit windows
  for (let i = 0; i < 14; i++) {
    const wx = x + 14 + ((i * 67) % Math.floor(w - 28));
    const wy = base - 24 - ((i * 41) % 90);
    rect(wx, wy, 5, 7, [240, 200, 110]);
  }
  // smoke plume from the middle tower
  const sx = x + w * 0.36; const sy = base - h * 0.38;
  circle(sx - 8, sy - 26, 22, [120, 118, 114], 0.85);
  circle(sx + 6, sy - 52, 28, [140, 138, 134], 0.85);
  circle(sx + 2, sy - 82, 34, [160, 158, 154], 0.8);
  circle(sx, sy - 6, 20, ORANGE, 0.9);
  circle(sx + 10, sy + 2, 12, [255, 170, 60], 0.9);
}
function artMine(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [232, 214, 178]);
  circle(x + w * 0.8, y + h * 0.24, 16, [240, 200, 120]);
  // desert hills
  poly([[x, y + h * 0.72], [x + w * 0.4, y + h * 0.55], [x + w * 0.75, y + h * 0.7], [x + w, y + h * 0.6], [x + w, y + h], [x, y + h]], [196, 164, 120]);
  // headframe (mine tower)
  const bx = x + w * 0.42; const by = y + h * 0.62;
  line(bx, by, bx + 26, y + h * 0.12, 5, [60, 48, 36]);
  line(bx + 52, by, bx + 26, y + h * 0.12, 5, [60, 48, 36]);
  line(bx + 4, by - 18, bx + 48, by - 18, 4, [60, 48, 36]);
  rect(bx + 20, y + h * 0.12 - 8, 12, 10, [60, 48, 36]);
  // truck
  rect(x + w * 0.68, y + h * 0.74, 52, 16, [120, 80, 40]);
  rect(x + w * 0.68 + 34, y + h * 0.66, 18, 12, [120, 80, 40]);
  circle(x + w * 0.68 + 12, y + h * 0.74 + 18, 6, INK);
  circle(x + w * 0.68 + 40, y + h * 0.74 + 18, 6, INK);
}
function artCapitol(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [214, 224, 232]);
  const cx = x + w / 2; const base = y + h * 0.92;
  // dome
  poly([[cx - 52, base], [cx - 52, base - 30], [cx - 34, base - 48], [cx + 34, base - 48], [cx + 52, base - 30], [cx + 52, base]], [250, 248, 242]);
  circle(cx, base - 48, 24, [250, 248, 242]);
  rect(cx - 2, base - 86, 4, 14, [90, 90, 90]);
  poly([[cx - 10, base - 86], [cx + 10, base - 86], [cx, base - 78]], RED);
  // columns
  for (let i = -2; i <= 2; i++) rect(cx + i * 24 - 6, base - 30, 12, 30, [235, 233, 226]);
  rect(cx - 78, base - 34, 156, 5, [235, 233, 226]);
  // wings
  rect(x + 8, base - 22, 74, 22, [228, 226, 220]);
  rect(x + w - 82, base - 22, 74, 22, [228, 226, 220]);
  // flag
  line(cx, base - 70, cx, base - 84, 2, INK);
  poly([[cx, base - 84], [cx + 16, base - 80], [cx, base - 76]], [31, 78, 121]);
}
function artJet(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  // sea
  rect(x, y + h * 0.66, w, h * 0.34, [38, 92, 138]);
  for (let i = 0; i < 5; i++) {
    const wy = y + h * (0.7 + i * 0.06);
    line(x + 10 + (i % 2) * 20, wy, x + w - 10 - (i % 3) * 14, wy, 2, [220, 235, 245]);
  }
  // jet silhouette
  const jx = x + w * 0.3; const jy = y + h * 0.34;
  poly([[jx, jy - 8], [jx + 78, jy + 2], [jx + 96, jy + 8], [jx + 78, jy + 12], [jx + 30, jy + 12], [jx + 18, jy + 26], [jx + 8, jy + 12], [jx - 22, jy + 10], [jx - 8, jy + 2]], [40, 44, 52]);
  // drone boat
  const bx = x + w * 0.62; const by = y + h * 0.78;
  poly([[bx, by], [bx + 64, by], [bx + 54, by + 12], [bx + 8, by + 12]], [240, 238, 232]);
  line(bx + 32, by, bx + 32, by - 18, 3, [60, 60, 60]);
  circle(bx + 32, by - 20, 4, RED);
}
function artBank(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [228, 226, 218]);
  const cx = x + w / 2; const base = y + h * 0.9;
  poly([[cx - 70, base - 52], [cx, base - 84], [cx + 70, base - 52]], [90, 96, 104]);
  for (let i = -2; i <= 2; i++) rect(cx + i * 26 - 6, base - 52, 12, 52, [250, 248, 242]);
  rect(cx - 84, base - 56, 168, 5, [250, 248, 242]);
  // rising arrow
  line(x + 14, y + h * 0.62, x + w - 16, y + h * 0.2, 5, GREEN);
  poly([[x + w - 16, y + h * 0.2], [x + w - 34, y + h * 0.2], [x + w - 16, y + h * 0.36]], GREEN);
  circle(x + 14, y + h * 0.62, 5, GREEN);
}
function artChart(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [244, 240, 232]);
  // axes
  line(x + 12, y + 10, x + 12, y + h - 12, 2, MUTED);
  line(x + 12, y + h - 12, x + w - 10, y + h - 12, 2, MUTED);
  // falling line
  const pts: Array<readonly [number, number]> = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const px = x + 18 + (i * (w - 36)) / (n - 1);
    const py = y + 16 + (i * (h - 34)) / (n - 1) + (i === 3 ? -8 : 0);
    pts.push([px, py]);
  }
  for (let i = 0; i + 1 < pts.length; i++) line(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], 4, RED);
  for (const [px, py] of pts) circle(px, py, 4, RED);
  circle(pts[pts.length - 1]![0], pts[pts.length - 1]![1], 7, RED);
}
const ART: Record<string, (x: number, y: number, w: number, h: number) => void> = {
  gaza: artGaza, mine: artMine, capitol: artCapitol, jet: artJet, bank: artBank, chart: artChart,
};

// ---- PNG encoder ----
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8)) >>> 0;
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---- layout ----
interface Story { art: string; body: string; headline: string; kicker: string; source: string; }
interface News { also: string; dateline: string; footer: string; lead: Story; masthead: string; stories: Story[]; tagline: string; }

const news = JSON.parse(readFileSync(new URL('./news.json', import.meta.url), 'utf8')) as News;
const M = 36; // margin
const CW = W - 2 * M; // 952

// Masthead
drawCentered(news.masthead, W / 2, 78, 62, INK, true);
hline(M, 96, CW, 3, INK);
drawText(news.dateline, M, 126, 19, RED, true);
const tagW = textWidth(news.tagline, 19, false);
drawText(news.tagline, W - M - tagW, 126, 19, MUTED, false);
hline(M, 138, CW, 1, RULE);

// Lead story
const lead = news.lead;
const leadTW = 600;
const leadArtX = 652; const leadArtW = W - M - leadArtX; // 336
const leadArtY = 156; const leadArtH = 280;
drawText(lead.kicker, M, 178, 20, RED, true);
const leadHL = wrapText(lead.headline, leadTW, 40, true);
drawPara(lead.headline, M, 190, leadTW, 40, INK, true, 50);
const leadBodyY = 190 + 50 * leadHL.length + 8;
drawPara(lead.body, M, leadBodyY, leadTW, 21, INK, false, 27);
const leadSrcY = leadBodyY + 27 * wrapText(lead.body, leadTW, 21, false).length + 12;
drawText(lead.source, M, leadSrcY, 15, MUTED, false);
rect(leadArtX, leadArtY, leadArtW, leadArtH, CARD);
ART[lead.art]!(leadArtX, leadArtY, leadArtW, leadArtH);
hline(leadArtX, leadArtY + leadArtH, leadArtW, 2, INK);

// Row 1: three stories
hline(M, 446, CW, 2, INK);
const colW = 304; const colGap = 20;
const row1Y = 462;
news.stories.slice(0, 3).forEach((s, i) => {
  const x = M + i * (colW + colGap);
  const artH = 96;
  rect(x, row1Y, colW, artH, CARD);
  ART[s.art]!(x, row1Y, colW, artH);
  let y = row1Y + artH + 22;
  drawText(s.kicker, x, y, 16, RED, true);
  y += 8;
  y = drawPara(s.headline, x, y, colW, 24, INK, true, 28);
  y += 4;
  y = drawPara(s.body, x, y, colW, 16, INK, false, 20);
  drawText(s.source, x, y + 10, 12, MUTED, false);
  if (i < 2) rect(x + colW + 10, row1Y, 1, 300, RULE);
});

// Row 2: two stories
hline(M, 778, CW, 2, INK);
const row2Y = 794;
const halfW = 466;
news.stories.slice(3).forEach((s, i) => {
  const x = M + i * (halfW + colGap);
  const artW = 150; const artH = 100;
  rect(x + halfW - artW, row2Y + 22, artW, artH, CARD);
  ART[s.art]!(x + halfW - artW, row2Y + 22, artW, artH);
  let y = row2Y + 22;
  drawText(s.kicker, x, y, 16, RED, true);
  y += 8;
  y = drawPara(s.headline, x, y, halfW - artW - 16, 24, INK, true, 28);
  y += 4;
  y = drawPara(s.body, x, y, halfW - artW - 16, 16, INK, false, 20);
  drawText(s.source, x, y + 10, 12, MUTED, false);
});

// Footer
hline(M, 972, CW, 1, RULE);
drawText(news.also, M, 992, 15, INK, false);
drawText(news.footer, M, 1014, 13, MUTED, false);

// ---- write ----
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, 'entry.png'), png);
if (png.length > 1048576) console.error(`picture cap: entry.png is ${png.length.toLocaleString('en-US')} bytes (max 1,048,576)`);
console.log(`wrote entry.png: ${W}x${H}, ${png.length.toLocaleString('en-US')} bytes`);
