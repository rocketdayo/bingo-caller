# このリポジトリでの作業ルール

- 変更を加えたら、そのつど確認してコミットし、`origin`（`main`）へ push する。未コミット・未 push の変更を残さない。
- コミットメッセージは変更内容が分かる簡潔な英語1行にする（例: `Add manual reel stop mode`）。
- サイトはビルド不要の静的ファイル（`index.html` / `styles.css` / `app.js` / `machine.js` / `vendor/three.min.js` / `version.json`）。`index.html` を直接開いて動く状態を保つ。
- 3D演出は `machine.js`（Three.js r147 を `vendor/three.min.js` に同梱）。WebGLが使えない環境では `app.js` 側の2D演出に自動で切り替える。
- サイトを更新したら、`app.js` の `APP_VERSION` と `version.json` の `version` を同じ新しい値に上げる。ずれていると更新のお知らせが出る。
- コミット前に `node --check app.js` を実行して構文を確認する。
- 効果音は入れない（教室で突然鳴ると困るため）。
