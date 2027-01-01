// 共有画像の部品を作る。できた src/parts.bin をサーバーがつなげて、1枚のPNGにする
// 部品はどれも幅1200pxの横長の帯。圧縮済みなので、つなげるだけで済み、無料枠の計算時間に収まる
import { chromium } from '@playwright/test';
import { PNG } from 'pngjs';
import { crc32, deflateRawSync, constants } from 'node:zlib';
import { rmSync, writeFileSync } from 'node:fs';
import { PEOPLE, TIMEOUT_REASON, FAST_LIMIT, AI_LIMIT, MAX_TIME, ENDINGS, TIMEOUT, numberOf } from '../public/game-data.js';

const W = 1200, root = new URL('../', import.meta.url);
const ramp = (a, b, n) => Array.from({ length: n }, (_, i) => a.map((v, k) => Math.round(v + (b[k] - v) * i / (n - 1))));
const C = { blue: [31, 74, 99], white: [255, 255, 255], ink: [23, 34, 43], sub: [86, 96, 105], red: [207, 36, 24] };
const palette = [...ramp(C.white, C.ink, 14), ...ramp(C.white, C.red, 14).slice(1), ...ramp(C.white, C.blue, 12).slice(1), ...ramp(C.white, C.sub, 8).slice(1)];
const cache = new Map();
const nearest = (r, g, b) => {
  const key = r << 16 | g << 8 | b;
  if (!cache.has(key)) {
    let best = 0, d = Infinity;
    palette.forEach((p, i) => { const e = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (e < d) { d = e; best = i; } });
    cache.set(key, best);
  }
  return cache.get(key);
};
const adler = data => { let a = 1, b = 0; for (const v of data) { a = (a + v) % 65521; b = (b + a) % 65521; } return (b << 16 | a) >>> 0; };

const stamp = t => `<div style="position:absolute;left:36px;top:40px;width:250px;height:250px;box-sizing:border-box;border:12px double #cf2418;border-radius:50%;color:#cf2418;display:grid;place-items:center;font:800 72px 'Shippori Mincho B1';rotate:-14deg;white-space:nowrap">${t}</div>`;
const sheet = (h, body, extra = '') => ({ h, html: `<div style="position:absolute;inset:0 60px;background:#fff;${extra}">${body}</div>` });
const center = 'position:absolute;inset:0;display:grid;place-items:center;white-space:nowrap;';
const line = t => sheet(54, `<div style="${center}font-size:30px">${t}</div>`);
const row = (name, why) => sheet(54, `<div style="position:absolute;inset:0 90px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid #cdd3d6;font-size:30px;white-space:nowrap"><span style="color:#566069">${name}</span><span style="color:#cf2418">${why}</span></div>`);
const sec = t => (t / 10).toFixed(1);

const strips = {};
for (const [key, { mark, head }] of Object.entries(ENDINGS)) strips[`top-${key}`] = {
  h: 360, html: `<div style="position:absolute;left:60px;right:60px;top:0;height:56px;display:flex;justify-content:space-between;align-items:center;font-size:26px;color:#fff"><span>お祈りメーカー</span><span>選考終了</span></div>
  <div style="position:absolute;inset:56px 60px 0;background:#fff;border-radius:10px 10px 0 0">${stamp(mark)}
  <div style="position:absolute;left:310px;right:10px;top:84px;font-size:28px;color:#566069">部長が決めた、あなたの合否</div>
  <div style="position:absolute;left:308px;top:130px;font-size:74px;line-height:1.3;white-space:nowrap">${head}</div></div>` };
for (let t = 0; t <= MAX_TIME; t++) strips[`time-${t}`] = line(t <= AI_LIMIT ? `${sec(t)}秒で3人。採用AIより速いので、AIを解約しました。`
  : t < FAST_LIMIT
  ? `${sec(t)}秒で3人。履歴書、読んでいませんね。`
  : `${sec(t)}秒かけて長所を読み、そのうえで全員落としました。`);
strips['line-late'] = line('部長に仕事をさせたのは、あなたが初めてです。');
for (let t = AI_LIMIT + 1; t <= MAX_TIME; t++) {
  strips[`whistle-${t}`] = line(`${sec(t)}秒で3人。落とした理由が、全部弊社の問題でした。`);
  strips[`sontaku-${t}`] = line(`${sec(t)}秒で忖度完了。次の部長はあなたです。私はどうなりますか。`);
}
strips['line-boss'] = line('一度も働きませんでした。弊社の役員と、まったく同じです。');
PEOPLE.forEach((tier, i) => tier.forEach(([name, good], p) => {
  good.forEach(([, why], w) => { strips[`row-${i}-${p}-${numberOf(w)}`] = row(name, why); });
  strips[`row-${i}-${p}-${TIMEOUT}`] = row(name, TIMEOUT_REASON);
}));
strips.end = sheet(54, ''); // 下端はXがタイトルを重ねるので空けておく

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const tab = await browser.newPage({ viewport: { width: W, height: 360 } });
const tmp = new URL('.parts.html', root);
writeFileSync(tmp, `<!DOCTYPE html><html lang="ja"><meta charset="utf-8">
<link rel="stylesheet" href="node_modules/@fontsource/biz-udpgothic/700.css"><link rel="stylesheet" href="node_modules/@fontsource/shippori-mincho-b1/800.css">
<body style="margin:0;width:${W}px;background:#1f4a63;color:#17222b;font:700 30px 'BIZ UDPGothic'"><div id="s" style="position:relative;width:${W}px;overflow:hidden"></div>`);
await tab.goto(tmp.href);
const index = {}, chunks = [];
let offset = 0;
for (const [name, { h, html }] of Object.entries(strips)) {
  await tab.evaluate(async ([h, html]) => {
    const s = document.getElementById('s'); s.style.height = `${h}px`; s.innerHTML = html;
    s.getBoundingClientRect(); await document.fonts.ready;
    if ([...document.fonts].some(f => f.status === 'error')) throw new Error('フォントを読めません');
  }, [h, html]);
  const over = await tab.evaluate(() => [...document.querySelectorAll('#s *')].some(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth));
  if (over) throw new Error(`文字がはみ出しています: ${name}`);
  const png = PNG.sync.read(await tab.screenshot({ clip: { x: 0, y: 0, width: W, height: h } }));
  const raw = Buffer.alloc(h * (W + 1)); // 各行の先頭は、フィルターなしを表す0
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; raw[y * (W + 1) + 1 + x] = nearest(png.data[o], png.data[o + 1], png.data[o + 2]); }
  // 前後とつなげられる形（フルフラッシュ）で圧縮し、IDATチャンクにしておく
  const body = deflateRawSync(raw, { level: 9, finishFlush: constants.Z_FULL_FLUSH });
  const typed = Buffer.concat([Buffer.from('IDAT'), body]), chunk = Buffer.alloc(typed.length + 8);
  chunk.writeUInt32BE(body.length, 0); typed.copy(chunk, 4); chunk.writeUInt32BE(crc32(typed), chunk.length - 4);
  index[name] = [offset, chunk.length, h, adler(raw)];
  chunks.push(chunk); offset += chunk.length;
}
await browser.close(); rmSync(tmp);
writeFileSync(new URL('src/parts.bin', root), Buffer.concat(chunks));
writeFileSync(new URL('src/parts.json', root), JSON.stringify({ width: W, palette, index }));
console.log(`部品${chunks.length}個、${Math.round(offset / 1024)}KB`);
