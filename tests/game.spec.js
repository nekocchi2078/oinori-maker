import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { PEOPLE, decode, encode } from '../public/game-data.js';

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => /Content Security Policy/i.test(m.text()) && errors.push(m.text()));
  await page.goto('/');
});
test.afterEach(() => expect(errors).toEqual([]));

const start = async page => {
  await page.locator('#go').click({ force: true }); // ボタンは常に動いている
  await expect(page.locator('#order')).toBeVisible();
  await page.locator('#order').click();
};
// waits: 各応募者を落とすまでのミリ秒。nullは時間切れまで放置
const play = async (page, waits) => {
  for (const [i, wait] of waits.entries()) {
    await expect(page.locator('#count')).toHaveText(`${i + 1} / 3人目`, { timeout: 9000 });
    if (wait === null) continue;
    await page.waitForTimeout(wait);
    await page.locator('#list button').first().dblclick(); // 連打しても1人だけ落ちる
  }
  await expect(page.locator('#end')).toBeVisible({ timeout: 12000 });
  await expect(page.locator('#reasons li')).toHaveCount(3);
};
// 画面の結果、XとLINEのリンク、共有ページ、画像がすべて同じ結果を指している
const check = async (page, mark, head) => {
  await expect(page.locator('#mark')).toHaveText(mark);
  await expect(page.locator('#head')).toHaveText(head);
  const names = await page.locator('#reasons li').evaluateAll(l => l.map(e => e.firstChild.textContent));
  const whys = await page.locator('#reasons b').allTextContents();

  const x = new URL(await page.locator('#x').getAttribute('href')).searchParams.get('text');
  const line = new URL(await page.locator('#line').getAttribute('href')).searchParams;
  const url = x.match(/http\S+$/)[0];
  expect(line.get('url')).toBe(url);
  for (const t of [x, line.get('text')]) { expect(t).toContain(`【${mark}】${head}`); for (const w of whys) expect(t).toContain(w); }

  const code = new URL(url).pathname.replace('/r/', '');
  expect(decode(code).reasons).toEqual(names.map((n, i) => [n, whys[i]]));
  const { time } = decode(code);
  if (time !== null) await expect(page.locator('#extra')).toContainText(`${(time / 10).toFixed(1)}秒`);

  const html = await (await page.request.get(`/r/${code}`)).text();
  expect(html).toContain(`og:title" content="【${mark}】${head}｜`);
  for (const w of whys) expect(html).toContain(w);
  const image = new URL(html.match(/og:image" content="([^"]+)/)[1]).pathname;
  const res = await page.request.get(image);
  expect(res.headers()['content-type']).toBe('image/png');
  const png = PNG.sync.read(await res.body()); // 壊れていれば、ここで失敗する
  expect([png.width, png.height]).toEqual([1200, 630]);
  return code;
};

test('最初の画面がスマホで1画面に収まり、ボタンが見える', async ({ page }) => {
  await expect(page.locator('#go')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
test('速攻なら採用。画像を保存でき、もう一度遊べる', async ({ page }) => {
  await start(page); await play(page, [0, 0, 0]);
  await check(page, '採用', '即決すぎる');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  const download = page.waitForEvent('download');
  await page.locator('#image').click();
  expect((await download).suggestedFilename()).toBe('oinori-maker.png');
  await page.locator('#again').click();
  await play(page, [0, 0, 0]);
  await check(page, '採用', '即決すぎる');
});
test('じっくりなら不採用', async ({ page }) => {
  await start(page); await play(page, [2300, 2300, 2300]);
  await check(page, '不採用', '人の心とかないんか？');
});
test('一部だけ時間切れなら不採用', async ({ page }) => {
  await start(page); await play(page, [null, 0, 0]);
  await check(page, '不採用', '仕事が遅い');
});
test('全員放置なら役員として採用', async ({ page }) => {
  await start(page); await play(page, [null, null, null]);
  await check(page, '採用', '役員の器');
});
test('30人が同時に遊んでも、結果が混ざらない', async ({ request }) => {
  const codes = Array.from({ length: 30 }, (_, i) => encode([[i % 3, i % 3], [(i >> 1) % 3, (i >> 2) % 3], [(i >> 3) % 3, i % 2]], i * 5));
  expect(new Set(codes).size).toBe(30);
  const got = await Promise.all(codes.map(async c => [await (await request.get(`/r/${c}`)).text(), await (await request.get(`/i/${c}.png`)).body()]));
  got.forEach(([html, png], i) => {
    expect(html).toContain(`/i/${codes[i]}.png`);
    for (const [, why] of decode(codes[i]).reasons) expect(html).toContain(why);
    PNG.sync.read(png);
  });
  expect(new Set(got.map(([, png]) => png.toString('base64'))).size).toBe(30);
});
test('あり得ない結果のURLは受け付けない', async ({ request }) => {
  for (const c of ['000-151', '000', '003-22', 'ccc-1', '000-022', '0000-1', '<b>-1']) {
    expect(decode(c)).toBeNull();
    expect((await request.get(`/r/${encodeURIComponent(c)}`)).status()).toBe(404);
    expect((await request.get(`/i/${encodeURIComponent(c)}.png`)).status()).toBe(404);
  }
});
test('共有リンクを開くとゲームが始まる（前の形のリンクも）', async ({ page }) => {
  for (const path of ['/r/15a-22', '/r/slow']) {
    if (path === '/r/15a-22') expect(decode('15a-22').reasons[0][0]).toBe(PEOPLE[0][0][0]);
    await page.goto(path);
    await expect(page.locator('#go')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/');
  }
});
