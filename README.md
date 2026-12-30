# meguri

流れ図、システムの構成、データベース、画面を描けるアプリ。`.drawio` ファイルもそのまま開けます。無料で、アカウントは要りません。

**[アプリを開く](https://aozame-io.github.io/meguri/app/)** ・ [はじめての図（3 分）](https://aozame-io.github.io/meguri/ja/first) ・ [ガイド](https://aozame-io.github.io/meguri/ja/)

![故障の原因を探すフローチャートを開いたアプリ](site/images/editor-light.png)

エディターは、自分の Web アプリや [Soroe](https://github.com/aozame-io/soroe) のカタログに組み込むこともできます。まだ npm には出していません。名前や使い方は、これから変わることがあります。

## ガイド

| 読む人         | ページ                                                                                                                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| はじめて使う   | [はじめての図](docs/ja/first.md)、[アプリの使い方](docs/ja/app.md)、[基本の操作](docs/ja/basics.md)                                                                                     |
| AI と描く      | [AI と図を作る](docs/ja/ai.md)                                                                                                                                                          |
| 組み込む開発者 | [はじめかた](docs/ja/start.md)、[エディターを組み込む](docs/ja/editor.md)、[コードで図を扱う](docs/ja/code.md)、[ワークフロー](docs/ja/workflow.md)、[フォームと承認](docs/ja/forms.md) |

ほかのページの目次と、英語・中国語は[サイト](https://aozame-io.github.io/meguri/ja/)にあります。

## リポジトリの中身

| 場所                   | 中身                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `packages/core`        | 図の本体。読み書き、SVG と PNG、画面での操作。Najimu もフレームワークも使わない                            |
| `packages/meguri`      | `core` に、Najimu のパネルを付けたエディター。React、Preact で使える                                       |
| `packages/app`         | Mac や Windows に入れて使うアプリ。エディターでファイルを開く                                              |
| `packages/aws-icons`   | AWS の公式のアイコン（CC BY-ND 2.0、手を加えない）と、囲みと、よくある構成。アプリが、使うときに読み込む   |
| `packages/demo`        | 入れる前に試せるページ。1 つの HTML で、サーバーなしで開ける（`mise run build:demo`）                      |
| `packages/soroe-addon` | [Soroe](https://github.com/aozame-io/soroe) のカタログで、本物のストーリーを並べた画面遷移図を開くアドオン |
| `packages/catalog`     | エディターと部品のストーリーを並べたカタログ。[Soroe](https://github.com/aozame-io/soroe) で動く           |
| `site`                 | [ガイドと見本のサイト](https://aozame-io.github.io/meguri/ja/)。`docs/` を VitePress で表示する            |
| `tests/oracles`        | 「どんな図でも成り立つこと」を、たくさんの図を作って確かめる試験                                           |

コードは [soroe の `packages/diagram`](https://github.com/aozame-io/soroe/tree/49fa2a7f/packages/diagram) から写しました。それより前の履歴は soroe にあります。

## 開発

[mise](https://mise.jdx.dev/)、[rustup](https://rustup.rs)、Chrome を入れてから、次を実行します。

```sh
mise install         # ツールと依存関係
mise run check       # CI と同じ検査
mise run dev:catalog # カタログを開く
mise run build:app   # アプリを dist/app に書き出す
mise run site:build  # 公開するサイトを site/.vitepress/dist に書き出す
mise run build:native # アプリを自分の窓で開くプログラムにして dist/native に書き出す（試作。窓は @okeru/webview）
```

Chrome が見つからないときは、`BUN_CHROME_PATH` に実行ファイルの場所を書きます。

`mise run test:packed` は、npm に出す形を空のプロジェクトに入れて、動くか確かめます。公開の手順は [RELEASING.md](RELEASING.md) にあります。

## ライセンス

[MIT](LICENSE)。`packages/aws-icons/icons` の絵は AWS のもので、[CC BY-ND 2.0](packages/aws-icons/icons/README.md) です
