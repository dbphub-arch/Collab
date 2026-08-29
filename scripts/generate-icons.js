// One-off icon generator: writes solid-brand-color PNGs with a simple white
// "clock/checkmark" glyph for the PWA manifest. No external deps — hand-rolls
// a minimal PNG via zlib. Re-run with `node scripts/generate-icons.js` if the
// brand color changes.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const BRAND = [0x2f, 0x78, 0xff]; // #2f78ff
const WHITE = [0xff, 0xff, 0xff];

function crc32(buf) {
  let c;
  const table = crc32.table || (crc32.table = (() => {
    const t = [];
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })());
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function drawIcon(size, { maskable }) {
  const pixels = Buffer.alloc(size * size * 3);
  const pad = maskable ? Math.round(size * 0.16) : 0; // safe-zone margin for maskable icons
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - pad;

  // check-mark geometry (simple two-segment tick), thickness scales with size
  const thickness = Math.max(2, Math.round(size * 0.09));

  function distToSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax, aby = by - ay;
    const apx = px - ax, apy = py - ay;
    const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / (abx * abx + aby * aby)));
    const cx2 = ax + t * abx, cy2 = ay + t * aby;
    return Math.hypot(px - cx2, py - cy2);
  }

  const p1 = [cx - r * 0.45, cy + r * 0.05];
  const p2 = [cx - r * 0.1, cy + r * 0.4];
  const p3 = [cx + r * 0.5, cy - r * 0.35];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 3;
      const dCenter = Math.hypot(x - cx, y - cy);
      let color = BRAND;
      if (dCenter <= r) {
        const onTick =
          distToSegment(x, y, p1[0], p1[1], p2[0], p2[1]) <= thickness ||
          distToSegment(x, y, p2[0], p2[1], p3[0], p3[1]) <= thickness;
        color = onTick ? WHITE : BRAND;
      } else if (maskable) {
        color = BRAND; // fill full square for maskable so no transparent corners
      } else {
        color = null; // transparent-ish handled below (we still write brand for simplicity)
      }
      const c = color ?? BRAND;
      pixels[idx] = c[0];
      pixels[idx + 1] = c[1];
      pixels[idx + 2] = c[2];
    }
  }
  return pixels;
}

function encodePNG(size, pixels) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0; // filter type: none
    pixels.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }
  const idat = zlib.deflateSync(raw);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = path.join(__dirname, "..", "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { name: "icon-192.png", size: 192, maskable: false },
  { name: "icon-512.png", size: 512, maskable: false },
  { name: "icon-maskable-192.png", size: 192, maskable: true },
  { name: "icon-maskable-512.png", size: 512, maskable: true },
  { name: "apple-touch-icon.png", size: 180, maskable: false },
];

for (const t of targets) {
  const pixels = drawIcon(t.size, { maskable: t.maskable });
  const png = encodePNG(t.size, pixels);
  fs.writeFileSync(path.join(outDir, t.name), png);
  console.log("wrote", t.name);
}
