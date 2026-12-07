import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../public/icons');

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, Buffer.from(data)]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function signedDistRoundedBox(px, py, cx, cy, halfW, halfH, radius) {
  const dx = Math.abs(px - cx) - (halfW - radius);
  const dy = Math.abs(py - cy) - (halfH - radius);
  const outDist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inDist = Math.min(Math.max(dx, dy), 0);
  return outDist + inDist - radius;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function distToPolyline(px, py, pts) {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(
      px,
      py,
      pts[i][0],
      pts[i][1],
      pts[i + 1][0],
      pts[i + 1][1],
    );
    if (d < minD) minD = d;
  }
  return minD;
}

function sampleCubic(p0, p1, p2, p3, steps = 18) {
  const pts = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0[0] +
      3 * mt * mt * t * p1[0] +
      3 * mt * t * t * p2[0] +
      t * t * t * p3[0];
    const y =
      mt * mt * mt * p0[1] +
      3 * mt * mt * t * p1[1] +
      3 * mt * t * t * p2[1] +
      t * t * t * p3[1];
    pts.push([x, y]);
  }
  return pts;
}

function signedDistPolygon(px, py, poly) {
  let minSq = Infinity;
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = poly[i][0];
    const ay = poly[i][1];
    const bx = poly[j][0];
    const by = poly[j][1];

    const vx = bx - ax;
    const vy = by - ay;
    const wx = px - ax;
    const wy = py - ay;
    const lenSq = vx * vx + vy * vy;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
    const dx = px - (ax + t * vx);
    const dy = py - (ay + t * vy);
    const dSq = dx * dx + dy * dy;
    if (dSq < minSq) minSq = dSq;

    if ((ay > py) !== (by > py)) {
      const xIntersect = ax + ((py - ay) * (bx - ax)) / (by - ay);
      if (px < xIntersect) inside = !inside;
    }
  }
  const dist = Math.sqrt(minSq);
  return inside ? -dist : dist;
}

const TRAY_POLY = [
  [24, 80],
  [43, 80],
  [48, 91],
  [80, 91],
  [85, 80],
  [104, 80],
  [109, 85],
  [109, 100],
  [103, 108],
  [25, 108],
  [19, 100],
  [19, 85],
];

// Layer 1 (Back): Hand back, wrist, and curled index finger behind paper
const BACK_HAND_POLY = [
  [113, 18],
  [90, 21],
  ...sampleCubic([90, 21], [85, 21.5], [81, 19], [75, 19], 10),
  ...sampleCubic([75, 19], [67, 19], [61, 24], [60, 32], 12),
  [59, 38],
  [88, 40],
  [114, 34],
];

// Layer 2 (Middle): Lifted curved document sheet
const SHEET_POLY = [
  [27, 45],
  ...sampleCubic([27, 45], [35, 41], [57, 31], [74, 28], 18),
  ...sampleCubic([74, 28], [79, 44], [85, 59], [95, 72], 18),
  ...sampleCubic([95, 72], [82, 78], [68, 85], [54, 88], 18),
  ...sampleCubic([54, 88], [41, 78], [32, 62], [27, 45], 18),
];

// Layer 3 (Front): Thumb + palm gripping the front of the sheet
const THUMB_FILL_POLY = [
  [114, 34],
  [89, 40],
  [72, 47],
  ...sampleCubic([72, 47], [67, 49], [62, 46], [62, 41], 10),
  ...sampleCubic([62, 41], [62, 37], [66, 34], [71, 31], 10),
  [79, 27],
  [92, 24],
  [113, 21],
];

const THUMB_CREASE_LINE = [
  [79, 27],
  [68, 33],
  ...sampleCubic([68, 33], [64, 35.5], [62, 39], [62.5, 42.5], 10),
  ...sampleCubic([62.5, 42.5], [63.5, 46.5], [68, 48], [72.5, 46], 10),
  [89, 39.5],
  [114, 34],
];

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    bg[0] * (1 - a) + fg[0] * a,
    bg[1] * (1 - a) + fg[1] * a,
    bg[2] * (1 - a) + fg[2] * a,
  ];
}

function renderPlucktIcon(size) {
  const rgba = new Uint8Array(size * size * 4);
  const samples = 4;
  const scale = 128 / size;
  const aaWidth = Math.max(0.75, 0.55 * scale);

  const strokeTeal = [59, 91, 99]; // #3B5B63
  const trayColor = [221, 221, 218]; // #DDDDDA
  const white = [255, 255, 255];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = (x + (sx + 0.5) / samples) * scale;
          const py = (y + (sy + 0.5) / samples) * scale;

          const boxDist = signedDistRoundedBox(px, py, 64, 64, 60, 60, 28);
          if (boxDist > aaWidth) {
            continue;
          }
          const bgAlpha = Math.max(0, Math.min(1, 0.5 - boxDist / aaWidth));

          // Coastal slate-teal gradient (#94B0B7 -> #7697A0 -> #4A707A)
          const t = Math.max(
            0,
            Math.min(1, ((px - 16) * 0.45 + (py - 8) * 0.55) / 106),
          );
          let rgb;
          if (t < 0.45) {
            const k = t / 0.45;
            rgb = [
              148 + (118 - 148) * k,
              176 + (151 - 176) * k,
              183 + (160 - 183) * k,
            ];
          } else {
            const k = (t - 0.45) / 0.55;
            rgb = [
              118 + (74 - 118) * k,
              151 + (112 - 151) * k,
              160 + (122 - 160) * k,
            ];
          }

          if (boxDist > -3 && boxDist < -0.5 && py < 54) {
            const rimFade = Math.max(0, Math.min(1, (54 - py) / 28));
            rgb = blend(rgb, white, 0.22 * rimFade);
          }

          // Inbox tray
          const trayDist = signedDistPolygon(px, py, TRAY_POLY);
          if (trayDist < aaWidth) {
            rgb = blend(rgb, trayColor, 0.5 - trayDist / aaWidth);
          }

          // Layer 1: Back hand + index finger
          const backHandDist = signedDistPolygon(px, py, BACK_HAND_POLY);
          const outlineW = size <= 16 ? 4.2 : 2.8;
          if (backHandDist < outlineW + aaWidth) {
            rgb = blend(
              rgb,
              strokeTeal,
              0.5 - (backHandDist - outlineW) / aaWidth,
            );
          }
          if (backHandDist < aaWidth) {
            rgb = blend(rgb, white, 0.5 - backHandDist / aaWidth);
          }

          // Layer 2: Lifted document sheet
          const sheetDist = signedDistPolygon(px, py, SHEET_POLY);
          if (sheetDist < outlineW + aaWidth) {
            rgb = blend(
              rgb,
              strokeTeal,
              0.5 - (sheetDist - outlineW) / aaWidth,
            );
          }
          if (sheetDist < aaWidth) {
            rgb = blend(rgb, white, 0.5 - sheetDist / aaWidth);
          }

          // Two bold document lines
          const barHalf = size <= 16 ? 4.0 : 3.0;
          const b1 = distToSegment(px, py, 38, 55, 57, 47) - barHalf;
          const b2 = distToSegment(px, py, 45, 68, 68, 58) - barHalf;
          const barDist = Math.min(b1, b2);
          if (barDist < aaWidth && sheetDist < 0) {
            rgb = blend(rgb, strokeTeal, 0.5 - barDist / aaWidth);
          }

          // Layer 3: Front thumb + palm fill
          const thumbDist = signedDistPolygon(px, py, THUMB_FILL_POLY);
          if (thumbDist < aaWidth) {
            rgb = blend(rgb, white, 0.5 - thumbDist / aaWidth);
          }

          // Crisp thumb crease / outer thumb outline
          const creaseHalf = size <= 16 ? 3.2 : 2.35;
          const creaseDist = distToPolyline(px, py, THUMB_CREASE_LINE) - creaseHalf;
          if (creaseDist < aaWidth) {
            rgb = blend(rgb, strokeTeal, 0.5 - creaseDist / aaWidth);
          }

          accR += rgb[0] * bgAlpha;
          accG += rgb[1] * bgAlpha;
          accB += rgb[2] * bgAlpha;
          accA += bgAlpha;
        }
      }

      const count = samples * samples;
      const idx = (y * size + x) * 4;
      const finalA = accA / count;
      if (finalA > 0) {
        rgba[idx] = Math.round(accR / accA);
        rgba[idx + 1] = Math.round(accG / accA);
        rgba[idx + 2] = Math.round(accB / accA);
        rgba[idx + 3] = Math.round(finalA * 255);
      }
    }
  }

  return rgba;
}

mkdirSync(OUT_DIR, { recursive: true });

for (const size of [16, 48, 128]) {
  const rgba = renderPlucktIcon(size);
  const png = encodePng(size, size, rgba);
  const outPath = join(OUT_DIR, `icon-${size}.png`);
  writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${size}x${size}, ${png.length} bytes)`);
}
