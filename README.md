# お祈りメーカー

この優秀な人を、落とせ。15秒で終わる一発ネタゲームです。

https://oinori-maker.com

## 仕組み

- ゲームは `public/index.html` だけで、遊ぶ人のブラウザの中で動く
- 結果は `/r/15a-22` のような短い記号にして、URLに入れる。保存はしないので、データベースはない
- 共有画像は `/i/15a-22.png` を開いたときに、圧縮済みの部品（`src/parts.bin`）をつなげてその場で作る
- Cloudflare Workers で配信する

| 場所 | 役割 |
|---|---|
| `public/index.html` | 画面と動き |
| `public/game-data.js` | 応募者、理由、結末、URLの記号 |
| `src/worker.js` | 結果ごとの共有ページと画像 |
| `scripts/make-parts.mjs` | 画像の部品作り |
| `tests/` | 自動テスト |

## 開発

```
npm install
npx playwright install chromium
npm run dev    # http://localhost:8787
npm test
npm run parts  # 応募者、理由、結末の文章を変えたとき
```

## 公開

`main` に入った内容が、自動で https://oinori-maker.com に公開されます。変更はプルリクエストで行い、テストに合格してから `main` に入れます。

登場する人物と会社は架空です。共有画像の文字には BIZ UDPGothic と Shippori Mincho B1（SIL Open Font License 1.1）を使っています。
