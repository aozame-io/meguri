# 試せる見本

どれもブラウザーの中で動きます。インストールは要らず、描いたものがどこかに送られることもありません。

## 描いてみる

- **[エディター](https://aozame-io.github.io/meguri/demo/editor/)**: フローチャート、押して進める画面、空のページの 3 つを試せます。ページを閉じると変更は消えるので、残すときはダウンロードしてください。
- **[アプリ](https://aozame-io.github.io/meguri/app/)**: パソコンのファイルを開いて保存できます。一度開けば、オフラインでも使えます。パソコン、iPhone、iPad へのインストールのしかたは[図のアプリ](app.md)にあります。

## アプリに組み込んだ見本

エディターを組み込んだ、小さな React のアプリです。変更はこのブラウザーに残ります。

| 見本                                                                         | 見られるもの                                                                                                                                                                    | ソース                                                                                     |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [図を 1 つ](https://aozame-io.github.io/meguri/demo/react/)                  | [はじめかた](start.md)で作るアプリ。図を開いて保存する                                                                                                                          | [`examples/react`](https://github.com/aozame-io/meguri/tree/main/examples/react)           |
| [承認の流れ](https://aozame-io.github.io/meguri/demo/workflow/)              | 流れに沿って進む申請と、その流れを直すエディター。詳しくは[アプリのワークフロー](workflow.md)                                                                                   | [`examples/workflow`](https://github.com/aozame-io/meguri/tree/main/examples/workflow)     |
| [フォームと承認](https://aozame-io.github.io/meguri/demo/forms/)             | ドラッグで組み立てるフォーム、それに入力して出す申請、申請が通る流れ。画面はアプリのもので、`meguri` から借りるのは図だけ。詳しくは[フォームと承認をアプリに組み込む](forms.md) | [`examples/forms`](https://github.com/aozame-io/meguri/tree/main/examples/forms)           |
| [DB とボードとワークフロー](https://aozame-io.github.io/meguri/demo/sample/) | 図で設計する DB、表ごとの入力フォーム、入力したデータが並ぶカード、承認の流れをつないだ 1 つのアプリ。これは Preact で書いている                                                | [`packages/sample-app`](https://github.com/aozame-io/meguri/tree/main/packages/sample-app) |

## エディターの全部の機能

[カタログ](https://aozame-io.github.io/meguri/demo/catalog/)には、図の種類や道具ごとのストーリーが並び、エディターの props も変えられます。[Soroe](https://aozame-io.github.io/soroe/) で作っています。ソースは [`packages/catalog`](https://github.com/aozame-io/meguri/tree/main/packages/catalog) にあります。
