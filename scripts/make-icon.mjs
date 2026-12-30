#!/usr/bin/env node
/**
 * Generate the Android launcher icon PNGs (no image libraries needed — writes a
 * minimal RGBA PNG with zlib). Output: android/res/mipmap-*\/ic_launcher.png.
 *
 * Usage: node scripts/make-icon.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function png(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Draw the LingoMaster badge: emerald rounded square, dark base, white "L", amber dot. */
function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    rgba[i] = r;
    rgba[i + 1] = g;
    rgba[i + 2] = b;
    rgba[i + 3] = a;
  };
  const radius = size * 0.18;
  const inRounded = (x, y) => {
    const cx = Math.min(Math.max(x, radius), size - 1 - radius);
    const cy = Math.min(Math.max(y, radius), size - 1 - radius);
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2 + 0.5;
  };
  const s = size / 108; // design grid is 108 x 108
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inRounded(x, y)) continue;
      const gx = x / s;
      const gy = y / s;
      let r = 16,
        g = 185,
        b = 129; // #10b981
      if (gy > 78) {
        r = 5;
        g = 150;
        b = 105; // #059669 base strip
      }
      // white "L": stem x 40..54, y 28..82 plus foot x 40..74, y 70..82
      if ((gx >= 40 && gx <= 54 && gy >= 28 && gy <= 82) || (gx >= 40 && gx <= 74 && gy >= 70 && gy <= 82)) {
        r = 255;
        g = 255;
        b = 255;
      }
      // amber dot at (72, 30) radius 8
      const dx = gx - 72;
      const dy = gy - 30;
      if (dx * dx + dy * dy <= 64) {
        r = 251;
        g = 191;
        b = 36; // #fbbf24
      }
      set(x, y, r, g, b, 255);
    }
  }
  return png(size, size, rgba);
}

const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, px] of Object.entries(densities)) {
  const dir = path.join("android", "res", `mipmap-${density}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "ic_launcher.png"), drawIcon(px));
  console.log(`icon ${density}: ${px}px`);
}
