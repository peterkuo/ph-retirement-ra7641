// Minimalist document + balance scale geometric emblem for PH RA 7641 Retirement Pay.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function isInsideRoundedRect(nx, ny, x0, y0, x1, y1, r) {
  if (nx < x0 || nx > x1 || ny < y0 || ny > y1) return false;
  const cx = nx < x0 + r ? x0 + r : nx > x1 - r ? x1 - r : nx;
  const cy = ny < y0 + r ? y0 + r : ny > y1 - r ? y1 - r : ny;
  const dx = nx - cx;
  const dy = ny - cy;
  return dx * dx + dy * dy <= r * r;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      const ny = (y + 0.5) / n;
      const outer = isInsideRoundedRect(nx, ny, 0.22, 0.18, 0.78, 0.82, 0.08);
      const inner = isInsideRoundedRect(nx, ny, 0.29, 0.25, 0.71, 0.75, 0.04);
      const bar1 = nx >= 0.36 && nx <= 0.64 && ny >= 0.35 && ny <= 0.41;
      const bar2 = nx >= 0.36 && nx <= 0.64 && ny >= 0.47 && ny <= 0.53;
      const bar3 = nx >= 0.36 && nx <= 0.54 && ny >= 0.59 && ny <= 0.65;
      const dot = Math.hypot(nx - 0.62, ny - 0.62) <= 0.045;
      const ink = (outer && !inner) || bar1 || bar2 || bar3 || dot;
      data.writeUIntBE(ink ? 0xf5f3ec : 0x2f5746, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
