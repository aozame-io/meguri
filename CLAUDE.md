# CLAUDE.md

## 開発の入口

- 作業はすべて `mise run <タスク>` で行う（一覧は `mise tasks`）。package.json に scripts は無い。
- コミット・push の前に `mise run check`（CI と同じ検査）を通す。git フックを `LEFTHOOK=0` で飛ばさない。
- `api.osv.dev` に届かない環境では、`mise run audit` は CI に任せる。

## 決まり

- リポジトリのスクリプトはシェルではなく、`bun <ファイル>.ts` で動く TypeScript で書く。例外は `.claude/hooks/session-start.sh` だけ。
- lint・整形・型・CSS・Markdown・Rust などの決まりは `@aozame/dev-tools`（aozame-io で共通）。共通の決まりを変えたいときは dev-tools で直し、版を上げる。ルートの設定ファイルには、このリポジトリだけのことを書く。
- `for` や `while` は使わず、`map`・`filter`・`find`・`forEach` などで書く。要るとき（途中で止める、伸びる列をたどる、順に `await` する、ドラッグのたびに全部の図形で動くなど）は、直前の行の無効化コメントに、その場所の理由を書く。`oxlint-suppressions.json` に控えて済ませない。
- Node と typescript を依存に入れない。実行・型の検査・`.d.ts` は Bun（`bun check`、`Bun.build` の `dts`）で行う。Node を入れるのは、npm に置く `release:stage` のときだけ。共通の決まりに合っているかは `mise run lint:conventions` が見張る。
- 図の見た目は `Mark`（`packages/core/src/canvas/marks.ts`）で 1 回だけ書く。SVG も GPU も同じ `Mark` から描く。`packages/catalog/tests/painted.test.ts` が落ちたら、今ある要素と属性で書き直す。どうしても要るものだけ `packages/core/src/painter/flat.ts` に足す。
- draw.io のコード、図形の素材、アイコン、ひな形、名前、ロゴを使わない。`.drawio` を読み書きできるという説明にだけ名前を使う。
- Rust（`packages/core/engine`）を直したら、`mise run build:engine` で `src/engine/wasm.ts` を作り直して一緒にコミットする。
- `packages/core/src/canvas/` は図を知らない土台。ほかのフォルダを import しない（`tests/canvas.test.ts` が見張る）。
- `packages/core` は Najimu もフレームワークも import しない（`tests/boundaries.test.ts` が見張る）。`@meguri-dev/core/internal` と `@meguri-dev/core/later` は `packages/meguri` だけが使う。
- `core/src/stage.css` とエディターの CSS で、同じ要素の同じプロパティーを書かない。どちらが勝つかが、読み込む順番で変わる。
- 外から入るデータ（ファイル、リンク、クリップボード、ブラウザーの保存、`postMessage`、`fetch`、ネイティブの窓）は、入口で 1 回だけ Valibot で確かめる。`as` や手書きの `typeof` で済ませない。文字数・個数・大きさ・数値の範囲の上限（`packages/core/src/outside.ts` の `MOST`）も一緒に見て、超えたら理由を画面で伝える。合わない保存データは、読まないだけにして消さない。
- 文字と数値は `packages/core/src/brands.ts` のブランド型にする。外から来た値はスキーマを通し、リテラルや計算の結果は `sure(ThingId, 'a')` で型だけ付ける（検証しない）。無い id は `NO_THING`、試験の id は `packages/core/tests/ids.ts` の `thingId('a')`。新しい id は `newId()`、図形以外は `freshId(StyleId)`。画面の上の点と四角は `ScreenPoint` と `ScreenBox`。描画やドラッグの途中で検証しない。
- `.drawio` の読めない所を捨てない。編集せずに保存したら、同じ要素と属性が戻る。
- CSS のレイヤー `najimu` は Najimu と同じ順番で効かせるための名前なので、変えない。
- アプリの起動で読む量には上限がある（`packages/app/tests/build.test.ts`）。窓、パネル、書き出し、ファイルの読み取りなど大きい機能は、最初から後で読む形で足す。画面は `packages/meguri/src/later.tsx` の `later()`、処理は `await import()`。それだけが使う core のものは `packages/core/src/later.ts` から出す（`index.ts` と `internal.ts` から出すと、起動で読む側に入る）。それでも上げるときは、何が何バイト増えたかと、減らせない理由を PR に書く。
- エディターの見た目や操作を足したら、`packages/catalog/stories` にストーリーを足す。名前と説明の訳は `packages/catalog/texts` に書く（`tests/texts.test.ts` が見張る）。
- CI は、カタログの見た目を PR の向き先と比べ、違いがあれば落とす。`visual-report` を見て、わざと変えたものなら PR に「見た目の変更」のラベルを付け、落ちたジョブだけ回し直す。
- エディターの部品は、1 つずつのページを `packages/catalog/stories/parts` に置く。訳は `texts/partLabels.ts`、`partsJa.md`、`partsZh.md`。
- PR のカタログは `/meguri/preview/<PR の番号>/` で開ける（`preview.yml` が作り、`site.yml` が載せる）。PR のコードを、公開の権限を持つジョブで動かさない。
- npm への公開は `RELEASING.md` の手順で行い、最後の承認は人がする。
- 使い方が変わったら `docs/`（英語が原文）と、`docs/ja`、`docs/zh` を一緒に直す。props のコメントを変えたら `packages/catalog/texts/props.ts` の訳も直し、`mise run docs:props` で表を書き直す。
- サイト（`site/`、<https://aozame-io.github.io/meguri/>）は main に入ると公開される。`docs/` にページを足したら `site/locales.ts` の目次にも足す。アプリの場所 `/meguri/app/` は動かさない（入れた人のアプリが別のものになる）。
