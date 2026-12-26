# layer

Web の画面の中の図だけを、Rust と画面の部品（GPU）で描きます。まわりのボタン、パネル、文字の入力は、今までどおり Web の画面が受け持ちます。[packages/shell](../shell/README.md) の窓に入れて使います。試作で、npm には出していません。

meguri のことは何も知らない作りにしてあります。

## 使い方

窓は、`layer` を付けて作ります。

```ts
await pack({ page: 'dist/app', outdir: 'dist/native', id: 'io.example.app', layer: true });
```

画面は、窓が描けるときだけ、図を描く先を替えます。ブラウザーや、描けない窓では、自分で描きます。

```ts
import { canDraw, drawOver } from '@meguri-dev/layer';

if (canDraw()) {
  const place = drawOver(host, { rules, over, veil });
  place.append(svg); // place.ownerDocument.createElement で作ったもの
}
```

meguri では `mise run build:native:layer` で作れます。替える所は `packages/app/src/drawn.ts` だけです。

## 仕組み

1. 画面が図を描く先は、小さな DOM（`src/page/`）です。変わった所だけを、短い言葉（`src/talk.ts`）で窓に送ります。
2. 窓は同じ木を持ち（`host/src/tree.rs`）、変わった所だけを作り直して、vello と wgpu で描きます。
3. 描く板は、WebView の上に置いた、窓の一部です（`host/src/board/`）。メニューやダイアログなど、図の上に出るものの形に板を切り抜くので、下の画面がそのまま見えて、押せます。
4. 図の上のポインターは板が受け取り、何の上にあるかを調べて画面に伝えます。キーボードはいつも画面が持つので、文字の入力は変わりません。

窓に送る言葉には、`packages/shell` と同じ、起動のたびに変わる合い言葉が要ります。画面の中に置いた別のサイトの枠からは送れません。

## 確かめ方

- `mise run test:layer`: 小さな画面を本物の窓で開き、描いた物がポインターで分かるかを見ます。Linux では画面と `mesa-vulkan-drivers` が要ります。
- `mise run test:rust`: 形、重なり、ポインターの扱いの試験です。

## 分かっている弱い所

- Mac と Windows は、GitHub の Actions の「ネイティブ版」で、起動、図の上のポインター、ファイルを開いて動かして保存するところまでを試しています。人が使って確かめたのは Linux の X11 だけです。Wayland では XWayland を通します（`GDK_BACKEND=x11`）。それも無ければ、画面が自分で描きます。
- 板は切り抜くだけなので、図の上に出るメニューの影は消え、半透明のものは下の図と混ざりません。
- 図の上に出るものは、使う側が `over` で挙げます。挙げ忘れると、図の下に隠れます。
- Linux のタッチパッドの細かいスクロールは、ホイールの 1 目盛りずつになります。
- 読み上げには、図の中身は伝わりません。
