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
- `packages/core` は Najimu もフレームワークも import しない（`tests/boundaries.test.ts` が見張る）。`@meguri-dev/core/internal` は `packages/meguri` だけが使う。
- `core/src/stage.css` とエディターの CSS で、同じ要素の同じプロパティーを書かない。どちらが勝つかが、読み込む順番で変わる。
- `.drawio` の読めない所を捨てない。編集せずに保存したら、同じ要素と属性が戻る。
- `packages/sample-app` は、あとで別のリポジトリに分けるアプリ。`meguri/preact` だけを使い、`packages/` の中のファイルを import しない（`packages/sample-app/tests/boundaries.test.ts` が見張る）。保存は `src/store.ts` の `Store` を通す。
- CSS のレイヤー `najimu` は Najimu と同じ順番で効かせるための名前なので、変えない。
- エディターの見た目や操作を足したら、`packages/catalog/stories` にストーリーを足す。名前と説明の訳は `packages/catalog/texts` に書く（`tests/texts.test.ts` が見張る）。
- CI は、カタログの見た目を PR の向き先と比べ、違いがあれば落とす。`visual-report` を見て、わざと変えたものなら PR に「見た目の変更」のラベルを付け、落ちたジョブだけ回し直す。
- npm への公開は `RELEASING.md` の手順で行い、最後の承認は人がする。
- 使い方が変わったら `docs/`（英語が原文）と、`docs/ja`、`docs/zh` を一緒に直す。props のコメントを変えたら `packages/catalog/texts/props.ts` の訳も直し、`mise run docs:props` で表を書き直す。
- サイト（`site/`、<https://aozame-io.github.io/meguri/>）は main に入ると公開される。`docs/` にページを足したら `site/locales.ts` の目次にも足す。アプリの場所 `/meguri/app/` は動かさない（入れた人のアプリが別のものになる）。
