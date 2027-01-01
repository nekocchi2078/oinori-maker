// /r/記号      … 結果ごとの共有ページ（XやLINEが読む情報と画像のURL）
// /i/記号.png  … その結果の画像を、その場で組み立てて返す
// それ以外は public/ のファイルがそのまま配信され、ここは動かない
import { decode, ENDINGS } from '../public/game-data.js';
import { assemble } from './png.js';
import parts from './parts.json';
import bin from './parts.bin';

const common = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
const page = (origin, code, { ending, reasons }) => {
  const { mark, head } = ENDINGS[ending];
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>【${mark}】${head}｜お祈りメーカー</title>
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:site_name" content="お祈りメーカー">
<meta property="og:title" content="【${mark}】${head}｜お祈りメーカー">
<meta property="og:description" content="落とした理由：${reasons.map(r => r[1]).join('、')}。あなたも15秒で遊べます。">
<meta property="og:url" content="${origin}/r/${code}">
<meta property="og:image" content="${origin}/i/${code}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
</head>
<body>
<p><a href="/">お祈りメーカーで遊ぶ</a></p>
<script>location.replace('/')</script>
</body>
</html>
`;
};
const image = ({ picks, time, ending }) => assemble(parts, bin, [
  `top-${ending}`, time === null ? `line-${ending}` : `${ending}-${time}` in parts.index ? `${ending}-${time}` : `time-${time}`,
  ...picks.map(([p, w], i) => `row-${i}-${p}-${w}`), 'end',
]);

export default {
  fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    const { pathname, origin } = new URL(request.url);
    const [, kind, code] = /^\/(r|i)\/([0-9a-e]{3}(?:-\d{1,3})?)(?=\.png$|$)/.exec(pathname) ?? [];
    const result = code && decode(code);
    if (result && kind === 'i' && pathname === `/i/${code}.png`) return new Response(image(result), {
      headers: { ...common, 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' } });
    if (result && kind === 'r' && pathname === `/r/${code}`) return new Response(page(origin, code, result), {
      headers: { ...common, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600',
        'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } });
    return new Response('ページが見つかりません', { status: 404, headers: { ...common, 'Content-Type': 'text/plain; charset=utf-8' } });
  },
};
