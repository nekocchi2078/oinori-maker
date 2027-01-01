// 圧縮済みの帯をつなげて、1枚のPNGにする
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = bytes => { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const out = new Uint8Array(data.length + 12), view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(data.length + 8, crc(out.subarray(4, data.length + 8)));
  return out;
};
const M = 65521;
// 2つのAdler-32を、元のデータなしで合わせる
const combine = (x, y, len) => {
  const a1 = x & 0xffff, b1 = x >>> 16, a2 = y & 0xffff, b2 = y >>> 16, r = len % M;
  const a = (a1 + a2 + M - 1) % M, b = (r * ((a1 + M - 1) % M) + b1 + b2) % M;
  return (b << 16 | a) >>> 0;
};

export const assemble = ({ width, palette, index }, bin, names) => {
  const height = names.reduce((h, n) => h + index[n][2], 0);
  const head = new Uint8Array(13), view = new DataView(head.buffer);
  view.setUint32(0, width); view.setUint32(4, height); head[8] = 8; head[9] = 3; // 8ビットのパレット画像
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head), chunk('PLTE', Uint8Array.from(palette.flat())), chunk('IDAT', Uint8Array.of(0x78, 1))];
  let sum = 1;
  for (const n of names) {
    const [at, len, h, adler] = index[n];
    parts.push(new Uint8Array(bin, at, len));
    sum = combine(sum, adler, h * (width + 1));
  }
  const tail = Uint8Array.of(3, 0, sum >>> 24, sum >>> 16, sum >>> 8, sum);
  parts.push(chunk('IDAT', tail), chunk('IEND', new Uint8Array()));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
