# shell

作ってある Web アプリを、そのまま自分の窓で開くための小さな枠です。Tauri や Electron は使いません。ブラウザは OS に入っているもの（WebView）を使うので、配るものに含めません。試作で、npm には出していません。

meguri のことは何も知らない作りにしてあり、あとで okeru に移すつもりです。

## 使い方

```ts
import { pack } from '@meguri-dev/shell';

await pack({ page: 'dist/app', outdir: 'dist/native', id: 'io.example.app' });
```

`page` は、`index.html` と `manifest.webmanifest` のあるフォルダーです。`id` は、ほかのアプリと重ならない名前で、Mac がアプリを見分けるのに使います。設定ファイルはありません。名前、アイコン、開けるファイルの種類は manifest から取ります。

```text
dist/native/
  meguri    窓。`./meguri 図.megu` でファイルを開く
  page/     Web アプリ。渡したものと同じ
  page.js   窓が画面に足す分
```

Mac では、同じ中身を `meguri.app` にまとめます。manifest の `file_handlers` にある種類のファイルは、Finder の「このアプリケーションで開く」に出ます。いつも使うアプリは変えません。

meguri では `mise run build:native` で作れます。

画面の一部だけを窓が Rust で描く形もあります（`layer: true`、[packages/layer](../layer/README.md)）。付けなければ、窓は小さいままです。

## 画面の側は変えない

この枠だけの命令は作っていません。インストールした Web アプリが Chrome と Edge で使えるものを、同じ名前で用意します。だから、PWA として動くアプリは、書き直さずに動きます。

| 画面が使うもの                              | 窓がすること                                   |
| ------------------------------------------- | ---------------------------------------------- |
| `showOpenFilePicker`、`showSaveFilePicker`  | OS のファイルを選ぶ画面を出す                  |
| `FileSystemFileHandle` の読み込みと書き込み | 選ばれたファイルを読む、上書きする             |
| `launchQueue`                               | 一緒に開いたファイルを渡す                     |
| `beforeunload`                              | 保存していない変更があれば、閉じる前に確かめる |
| `<a download>`（`blob:` と `data:`）        | 保存する場所をたずねる                         |
| `document.title`                            | 窓の名前にする                                 |
| ほかのサイトへのリンク                      | いつものブラウザで開く                         |

## 画面から触れる範囲

- 触れるファイルは、人が選んだものと、一緒に開いたものだけです。画面にはファイルの番号と名前だけを渡し、場所は渡しません。場所を言って開く命令はありません。
- 窓への命令には、起動のたびに変わる合い言葉が要ります。画面の中に置いた別のサイトの枠には、合い言葉を渡しません。
- 窓の中では、アプリ自身のページだけを開きます。
- 書き込みは、隣に全部書いてから置き換えます。途中で落ちても、元のファイルは壊れません。

`mise run test:shell` が、本物の窓でこれを確かめます。

## 中で使っているもの

[wry](https://github.com/tauri-apps/wry)（OS の WebView を呼ぶ）、[tao](https://github.com/tauri-apps/tao)（窓）、[rfd](https://github.com/PolyMeilex/rfd)（ファイルを選ぶ画面）です。wry と tao は Tauri のチームが作っている部品です。Tauri 本体（設定、権限の仕組み、プラグイン、専用のコマンド）は入りません。

OS の WebView を直接呼ばないのは、Mac、Windows、Linux の 3 つを別々に書くことになり、wry では約 1 万行あるためです。使う場所は `host/src/window.rs` にほぼまとめてあるので、あとで差し替えられます。

## まだ無いもの

わざと入れていません。要ると分かったものから足します。

- 配るための署名（Mac の公証も）、Windows のインストーラー、自動の更新。署名が無いので、ダウンロードした Mac と Windows では、開く前に警告が出ます
- Windows と Linux で、ファイルのダブルクリックで開くための登録と、プログラムそのもののアイコン（窓のアイコンは出ます）
- メニュー（Mac だけ、コピーや終了のキーのために最小限を出す）、トレイ、通知
- 画面から新しい窓を開くこと、窓の大きさと場所を覚えること
- フォルダーを開くこと、`createWritable` での途中からの書き込み
- 画面の中に、ほかのサイトを枠（`iframe`）で出すこと

GitHub の Actions で「ネイティブ版」を手で動かすと、Mac、Windows、Linux の本物の OS で、窓の試験と、meguri のアプリ全体の試験（ファイルを開く、動かす、保存する）を回します。ファイルを選ぶ画面と、人がマウスで使ったときの様子は、Linux でしか見ていません。
