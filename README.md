# meguri

図を描いて、画面もデザインできるエディター。Web アプリに組み込むことも、[Soroe](https://github.com/aozame-io/soroe) の中で画面の試作とレビューに使うこともできるようにします。

**[ガイドと、試せるエディター](https://aozame-io.github.io/meguri/ja/)**

まだ npm には出していません。名前や使い方は、これから変わることがあります。

## 中身

| 場所                   | 中身                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `packages/core`        | 図の本体。読み書き、SVG と PNG、画面での操作。Najimu もフレームワークも使わない                            |
| `packages/meguri`      | `core` に、Najimu のパネルを付けたエディター。React、Preact、hono/jsx で使える                             |
| `packages/app`         | Mac や Windows に入れて使うアプリ。エディターでファイルを開く                                              |
| `packages/aws-icons`   | AWS の公式のアイコン（CC BY-ND 2.0、手を加えない）と、囲みと、よくある構成。アプリが、使うときに読み込む   |
| `packages/demo`        | 入れる前に試せるページ。1 つの HTML で、サーバーなしで開ける（`mise run build:demo`）                      |
| `packages/shell`       | 作ってある Web アプリを、OS の WebView を使って自分の窓で開く小さな枠（試作）                              |
| `packages/soroe-addon` | [Soroe](https://github.com/aozame-io/soroe) のカタログで、本物のストーリーを並べた画面遷移図を開くアドオン |
| `packages/catalog`     | エディターのストーリーを並べたカタログ。[Soroe](https://github.com/aozame-io/soroe) で動く                 |
| `site`                 | [ガイドと見本のサイト](https://aozame-io.github.io/meguri/ja/)。`docs/` を VitePress で表示する            |
| `tests/oracles`        | 「どんな図でも成り立つこと」を、たくさんの図を作って確かめる試験                                           |

コードは [soroe の `packages/diagram`](https://github.com/aozame-io/soroe/tree/49fa2a7f/packages/diagram) から写しました。それより前の履歴は soroe にあります。

## 使い方

- [はじめかた: 5 分で自分のアプリに入れる](docs/ja/start.md)（[English](docs/start.md)、[简体中文](docs/zh/start.md)）。そのまま動く見本は [examples/react](examples/react)
- [図のエディター](docs/ja/editor.md)（[English](docs/editor.md)、[简体中文](docs/zh/editor.md)）
- [フォームと承認をアプリに組み込む](docs/ja/forms.md)（[English](docs/forms.md)、[简体中文](docs/zh/forms.md)）。使う人がドラッグで作るフォームと承認の流れを、自分の画面の中に置く
- [アプリのワークフロー](docs/ja/workflow.md)（[English](docs/workflow.md)、[简体中文](docs/zh/workflow.md)）。承認のような流れを、図とデータの両方で扱う
- [Mac や Windows に入れるアプリ](docs/ja/app.md)（[English](docs/app.md)、[简体中文](docs/zh/app.md)）

## 開発

[mise](https://mise.jdx.dev/)、[rustup](https://rustup.rs)、Chrome を入れてから、次を実行します。

```sh
mise install         # ツールと依存関係
mise run check       # CI と同じ検査
mise run dev:catalog # カタログを開く
mise run build:app   # アプリを dist/app に書き出す
mise run site:build  # 公開するサイトを site/.vitepress/dist に書き出す
mise run build:native # アプリを自分の窓で開くプログラムにして dist/native に書き出す（試作）
```

Chrome が見つからないときは、`BUN_CHROME_PATH` に実行ファイルの場所を書きます。

`mise run test:packed` は、npm に出す形を空のプロジェクトに入れて、動くか確かめます。公開の手順は [RELEASING.md](RELEASING.md) にあります。

## ライセンス

[MIT](LICENSE)。`packages/aws-icons/icons` の絵は AWS のもので、[CC BY-ND 2.0](packages/aws-icons/icons/README.md) です
