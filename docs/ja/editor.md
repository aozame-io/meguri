# エディターを組み込む

アプリからエディターに渡せるものと、受け取れるものの説明です。まず動かすなら[はじめかた](start.md)、props の一覧は[エディターの props](props.md)、エディターを出さずに図を読み書きするなら[コードで図を扱う](code.md)を見てください。

> `meguri` はまだ npm にありません。最初の版が出るまでは、このリポジトリの `packages/meguri` にあります。

```sh
bun add meguri@alpha @najimu/ui
```

```tsx file=src/Plan.tsx
import { DiagramEditor, newDiagram, writeDiagram } from 'meguri/react';

export default function Plan() {
  return (
    <DiagramEditor
      label="Sign-in flow"
      defaultDiagram={newDiagram('Sign in')}
      onSave={(diagram) => {
        void fetch('/plan.megu', { method: 'PUT', body: writeDiagram(diagram) });
      }}
    />
  );
}
```

## 開くと保存

`readDiagram` でファイルを読み、`writeDiagram` でファイルの中身を作ります。その間、図は変化しない値です。編集すると新しい値ができ、`onChange` に渡ります。`onChange` が呼ばれるのは元に戻せる操作 1 つにつき 1 回で、ドラッグしている途中には呼ばれません。

```tsx file=src/OpenPlan.tsx
import { DiagramEditor, readDiagram, writeDiagram, type Diagram } from 'meguri/react';
import { useEffect, useState } from 'react';

export default function OpenPlan() {
  const [diagram, setDiagram] = useState<Diagram>();
  useEffect(() => {
    const open = async () => {
      const answer = await fetch('/plan.megu');
      setDiagram(await readDiagram(await answer.blob()));
    };
    void open();
  }, []);
  if (diagram === undefined) return <p>Loading…</p>;
  return (
    <DiagramEditor
      label="Sign-in flow"
      diagram={diagram}
      onChange={setDiagram}
      onSave={(now) => {
        void fetch('/plan.megu', { method: 'PUT', body: writeDiagram(now) });
      }}
    />
  );
}
```

`onSave` は、図の上での Ctrl+S（⌘S）と「ファイル」メニューの「保存」で呼ばれます。同じメニューから端末のファイルも開けます。`onOpen` を渡すと、代わりにアプリの方法でファイルを開きます。`fileItems` で「新規」などのアプリの項目を足せます。`barStart` と `barEnd` に図の名前やアプリのボタンを渡すと、エディターのバーに並ぶので、上のバーが 1 段で済みます。

`readDiagram` には、ファイルの文字列か、ファイルそのもの（`Blob`）を渡します。読めるのは、専用形式のファイル、`.drawio` ファイル（ページが圧縮されていてもよい）、1 ページだけのもの（`<mxGraphModel>`）、図のデータを含む SVG、PNG、HTML、[Visio のファイル](files.md#visio-のファイル)、[PowerPoint のファイル](files.md#powerpoint-のファイル)、[Mermaid と PlantUML のファイル](text.md#mermaid-のファイル)です。それ以外を渡すと `DiagramError` を投げます。もっと新しい版のエディターで作られたファイルでは、エラーの `isNewer` が true になります。ここで保存して中身が減らないように、そのようなファイルはまったく読み込みません。

自分の `onSave` でファイルを渡すときは、`saveFile(file, name)` を使えます。iPhone と iPad では、ホーム画面のアプリからダウンロードできないので、「"ファイル"に保存」のある共有シートを開きます。ボタンを押した直後に呼んでください。共有シートを閉じたときは `false` を返します。

```tsx file=src/SavedPlan.tsx
import { DiagramEditor, saveFile, writeDiagram } from 'meguri/react';

export const SavedPlan = () => (
  <DiagramEditor
    label="Plan"
    onSave={(diagram) => void saveFile(new Blob([writeDiagram(diagram, 'json')]), 'plan.megu')}
  />
);
```

## 表示だけにする

`readOnly` を付けると、拡大・縮小、全体図、検索、つながりをたどること、ページの切り替え、線の流れを止めること、[寸法と CSS](design.md#寸法と-css) を見ること、ダウンロードだけができます。

```tsx file=src/Shown.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Shown({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Sign-in flow" diagram={diagram} readOnly />;
}
```

図を動かさずに見せるだけなら、[`DiagramView`](workflow.md#どこまで進んだかを見せる) のほうがずっと軽く済みます。

## コメントを使う

使っている人の名前を `author` に渡すと、[コメント](review.md#コメント)を書けます。渡さないと、ファイルにあるコメントを読むだけになります。

```tsx file=src/Review.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

type ReviewProps = { diagram: Diagram; onChange: (diagram: Diagram) => void };

export function Review({ diagram, onChange }: ReviewProps) {
  return (
    <DiagramEditor
      label="Order flow"
      diagram={diagram}
      onChange={onChange}
      author="Mika"
      readOnly
    />
  );
}
```

この例のように `readOnly` も渡すと、図は変えられず、コメントだけを書けます。コメントは、どの形式でも図のファイルに保存され、`onChange` に渡る図にも入ります。画像と印刷には出ません。「元に戻す」を押しても、コメントは変わりません。

エディターは、渡された名前をそのまま使います。ファイルを持っている人は、中身を書き換えられます。誰が書いたかが大事なときは、保存する内容をサーバーで確かめてください。2 人が同時に書くと、それぞれのファイルに分かれます。エディターは 2 つを 1 つにまとめません。

## 大きさと言葉とテーマ

エディターの高さは 640 ピクセルで、`className` で変えられます。幅が 720 ピクセルより狭いと、図形の一覧と書式のパネルは図の上に重なり、最初は閉じています。1040 ピクセルより狭いと、拡大・縮小、「全体図」、検索などは「ほかの道具」に入り、上のバーは 1 段のままです。

色も `UiProvider` に合わせます（`tokens={{ accent: '#5b5bd6' }}` など）。エディターの中の文字とボタンは、図を広く見せるために、まわりの Najimu の部品より小さくしてあり、`fontSize` と `controlHeight` では変わりません。

言葉は `UiProvider` に合わせて、英語、日本語、中国語になります。エディター 1 つだけの言語は `locale` で決め、言葉を 1 つずつ変えるときは `words={{ save: 'Publish' }}` のように書きます。

何もしなければ、アプリには 3 つの言語の言葉が全部入ります。バンドラーの条件（conditions）に `meguri-one-language` を足すと、ブラウザーの言語のうち、言葉がある最初の 1 つだけを読みます。どれも無ければ英語です。圧縮後で約 40 KB 減ります。

```ts nocheck
// vite.config.ts
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  resolve: { conditions: ['meguri-one-language', ...defaultClientConditions] },
});
```

`Bun.build` では `conditions: ['meguri-one-language']` と書きます。ブラウザーだけで動き、ブラウザーの言語に合わせるアプリ向けです。この条件を付けると、`locale` や `UiProvider` でエディターの言葉は変わりません。スクリプトのいちばん外側で `await` を使うので、2021 年より後のブラウザーが要ります。

ダークテーマでは紙も暗くなります。図の色は、白い紙の上とほぼ同じくらい見分けられる色に変わります。白い塗りは暗く、黒い線は明るくなり、青は青のままです。ファイルの色は変わらず、書式のパネルの色の欄にもファイルの色が出ます。[色のスタイル](design.md#スタイル)や `.drawio` ファイルにダークテーマ用の色があれば、その色を使います。背景がもともと暗いページはどちらのテーマでも同じに見え、画像の色は変わりません。

何も選んでいないときに書式のパネルに出る「ダークテーマでも紙を白くする」を選ぶと、ライトテーマと同じ見た目になります。アプリから同じことをするには `paper="white"` を渡します。ダウンロードと印刷はいつも白い紙の色です。暗いページに載せる画像は `drawSvg(diagram, { theme: 'dark' })` で作れます。`drawPng` にも同じ `theme` があります。SVG をページの HTML に直接入れるときは、`theme: 'auto'` でそのページのテーマに合わせられます。ファイルとして渡すときは、`theme: 'reader'` で、開いた人の画面に合わせられます。

## マイ図形を保存する

登録した図形は、アプリが保存しなければページを閉じたときに消えます。保存するには次のように書きます。

```tsx file=src/OwnShapes.tsx
import { DiagramEditor, type OwnShape } from 'meguri/react';
import { useState } from 'react';

const KEY = 'my-shapes';
const saved = (): OwnShape[] => JSON.parse(localStorage.getItem(KEY) ?? '[]') as OwnShape[];

export default function OwnShapes() {
  const [shapes, setShapes] = useState<readonly OwnShape[]>(saved);
  return (
    <DiagramEditor
      label="Sign-in flow"
      ownShapes={shapes}
      onOwnShapesChange={(next) => {
        localStorage.setItem(KEY, JSON.stringify(next));
        setShapes(next);
      }}
    />
  );
}
```

アプリやスクリプトでライブラリのファイルを読み書きするときは、`readLibrary` と `writeLibrary` を使います。

## アイコンの集まりを渡す

アプリからは、こうした絵の集まりを `iconSets` で渡します。中身は、アイコン、囲み、その両方で作った構成です。AWS のものは [`packages/aws-icons`](https://github.com/aozame-io/meguri/tree/main/packages/aws-icons) にあり、npm にはまだ出していません。自分のものは次のように作ります。`inFiles` に `.drawio` ファイルでの名前を書くと、そのファイルを開いたときにも使います。

```tsx file=src/WithIconSet.tsx
import { DiagramEditor, type IconSet } from 'meguri/react';

const team: IconSet = {
  name: 'Our services',
  read: async () => [
    {
      kind: 'icon',
      id: 'pay',
      name: 'Payments',
      group: 'Services',
      uses: 'money',
      image: 'data:image/svg+xml;base64,…',
    },
    {
      kind: 'frame',
      id: 'zone',
      name: 'Zone',
      group: 'Frames',
      color: '#1f5fbf',
      width: 300,
      height: 200,
    },
  ],
};

export function WithIconSet() {
  return (
    <div style={{ height: '40rem' }}>
      <DiagramEditor label="Our services" iconSets={[team]} />
    </div>
  );
}
```

## MathJax を渡す

[数式](looks.md#数式)を使うには、アプリに MathJax をインストールし、`mathjax` を渡します。

```sh
bun add mathjax-full
```

```tsx file=src/Proof.tsx
import { mathjax } from 'meguri/math';
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Proof({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Proof" defaultDiagram={diagram} formulas={mathjax} />;
}
```

何も選んでいないときの書式パネルに「数式」が出るようになり、そのページの数式を描くかどうかを切り替えられます。MathJax は圧縮して
送ると約 600 KB で、「数式」をオンにしたページを最初に開いたときに読み込みます。`formulas` を渡さないときと、MathJax を読み込めない
ときは、書いたままの文字で表示します。

## 図の中に本物の画面を出す

図形のデータの `screen` には、ストーリーの名前が入っています。`screens` を渡すと、図形の中に本物のストーリーが出ます。

```tsx file=src/Flow.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

const stories = new Map([['pages-sign-in--empty', '/frame.html?id=pages-sign-in--empty']]);

function screens(name: string): HTMLElement | undefined {
  const src = stories.get(name);
  if (src === undefined) return undefined;
  return Object.assign(document.createElement('iframe'), { src, title: name });
}

export function Flow({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Order flow" defaultDiagram={diagram} screens={screens} />;
}
```

名前はファイルに書かれているものです。そのままアドレスとして使わず、アプリの一覧から探してください。

`screenList` に `[{ name, title, group }]` の一覧を渡すと、書式のパネルで図形に出す画面を選べます。`name` は `screens` に渡る名前です。

`scenario` に、ファイルの `scenarios` の ID を 1 つ渡すと、そのシナリオが通らない所が図の上で薄くなります。

## 部品集とカタログを渡す

アプリからは `kits` で渡します。部品を 1 つ使うと、その部品集が図に入ります。あとでアプリが別の版を渡すと「更新」のボタンが出るので、図をいつ新しくするかは使う人が決められます。

```tsx file=WithKits.tsx
import { DiagramEditor, readDiagram } from 'meguri/preact';

const parts = await readDiagram(await (await fetch('/parts.megu')).blob());

export default function WithKits() {
  return (
    <DiagramEditor label="Sign up" kits={[{ id: 'team', name: 'Team parts', diagram: parts }]} />
  );
}
```

`id` で新しい版を見分けるので、どの版でも同じにしてください。図は、画面を描くたびにではなく、1 回だけ読み込みます。

アプリからは、`openCatalog` で開いたカタログを `catalogs` で渡します。`defaultCatalogUrls` か `catalogUrls` を渡すと、使う人がほかのカタログも開けます。

```tsx file=WithCatalog.tsx
import { DiagramEditor, openCatalog } from 'meguri/preact';

const parts = await openCatalog('https://aozame-io.github.io/soroe/demo/showcase/');

export default function WithCatalog() {
  return <DiagramEditor label="Checkout" catalogs={[parts]} defaultCatalogUrls={[]} />;
}
```

読めるカタログがないとき、`openCatalog` は `CatalogError` を投げます。理由は `problem` に入ります。

`onCatalogFiles` を渡すと、フォルダーと ZIP のボタンが出ます。受け取ったファイルから `copyOf` でカタログを探し、`openCopy` で開きます。`copyOf` が返すのは普通のデータなので、IndexedDB に保存できます。開いたものは `catalogs` で渡します。「×」を押すと `onCatalogRemove` が呼ばれます。

## Soroe のカタログで使う

アドオン `@meguri-dev/soroe-addon` を入れると、Soroe のカタログにある `*.flow.json` が 1 つずつページになります。ページではこのエディターが開き、図形の中に本物のストーリーが出ます。

```ts nocheck
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

`soroe dev` では、「保存」を押すと、図の変更とコメントがファイルに書き込まれます。書き出したカタログには保存先のサーバーが無いので、見るだけになります。ファイルは `src/` の中から探します。ほかの場所にあるときは、`flowGlob` で指定します。

図の上には、ファイルにあるシナリオを選ぶ欄が出ます。図の下には、すべての画面と遷移の一覧があり、リンクからストーリーを開けます。1 つの画面にストーリーがいくつかあれば、書き出したカタログでは、どれを出すかをこの一覧で選べます。

カタログのコンポーネントは、図形の隣の「アセット」に並びます。押すとページに置かれ、パネルで props を変えられます。変わるのは図のその場所だけで、ストーリーは元のままです。ここでは、日本語も含めてどの文字も表示されます。play 関数の途中で止めた画面の props は変えられません。

ストーリーに play 関数がある部品では、ドキュメントのページの最後にも図が付きます。アドオンがストーリーを再生し、ページの見た目が変わるたびに 1 つの画面にします。線には、入力した文字と押したボタンが書かれます。ほかの画面遷移図と同じように、編集、試し、コメントができます。「保存」を押すと、`Form.stories.tsx` なら `Form.plays.json` というように、ストーリーの隣のファイルに書き込まれます。図はページを開くたびに作り直されますが、動かした場所、変えた名前、コメント、足したものは残り、消したものは戻りません。書き出したカタログには、プロジェクトのどのフォルダーに保存した図も入ります。プロジェクトの外にあるときは、`playsGlob` で場所を指定します。

画面の幅は 390 で、高さはストーリーに合わせて決まります。大きさを変えるときや図を出さないときは、部品の `parameters` に書きます。`preview.ts` に書くと、すべての部品に効きます。

```ts nocheck
parameters: { flow: { screen: { width: 1280, height: 800 } } } // or { flow: { disable: true } }
```

## ファイルの場所、文書、前の状態

- `file`: 図のファイルの場所。[AI に「ここ」と伝える](ai.md#ai-にここと伝える)ときにコピーされる文に入ります。
- `documentFolder`: [図から作った文書](documents.md#図から文書を作る)を保存し、次に見つけるためのフォルダー。
- `earlier`: 図の前の状態。[変わった所](review.md#変わった所)のパネルが最初から開いて違いが並び、ファイルを選ぶボタンは出ません。[アプリ](app.md#図の履歴)の履歴も、この形で表示しています。

## 大きな図

図形と線が合わせて 300 個以上あると、見えている所とそのまわりのものだけをページに置きます。残りは表示がそこに近づくと置かれます。全体図、検索、保存したファイルには、いつもすべてが入っています。自分のテストで図形の要素を探すときは、先にその図形が見える所まで表示を動かしてください。

図形と線は GPU が描きます。WebGL 2 と、約 220 KB のプログラムを使い、プログラムは要るときに読み込みます。数千個が一度に見えるときに、いちばん効きます。見た目は同じですが、文字の位置が最大で半ドットずれることがあります。プログラムを読み込むまでと、使えない環境では、ブラウザーが SVG で描きます。印刷とダウンロードもいつも SVG から作ります。本物の GPU が無い環境でも、数千個が見えているときのほかはブラウザーが描きます。

図形の要素は、ポインターのために、見えない形でページに残ります。図形と線が 300 個以上の図では、ポインターのまわりの要素だけがあります。自分のテストで要素を探すときは、先にポインターをその図形の上に動かしてください。

## Content-Security-Policy を使うページ

Content-Security-Policy を使うページでは、次を許可してください。

```text
script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:
```

図によその画像を出すときは `img-src` に、図形の中によそのページを出すときは `frame-src` に、そのアドレスを足してください。

許可が足りなくても、エディターは使えます。ファイルの中身は変わらず、次のことだけができません。

| 許可していないもの               | できないこと                                                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'wasm-unsafe-eval'`             | ブラウザーが SVG で描くので、数千個が見えているときに遅くなる。線がよけるのは両端の図形だけになる。配置のボタンに「つながりの近いものを集める」が出ない |
| `style-src` の `'unsafe-inline'` | 印刷が用紙の大きさに合わない                                                                                                                            |
| `img-src` の `data:` と `blob:`  | プレビュー、PNG のダウンロード、ファイルに入っている画像                                                                                                |
| `font-src` の `data:`            | エディターのボタンなどの文字が、システムの書体になる                                                                                                    |

WebAssembly を動かせないブラウザーは、1 行目と同じです。WebAssembly の 2 つのプログラムはスクリプトの中に入っているので、別のファイルを置く必要はありません。

## サーバーで描くとき

バンドラーでアプリを作ると、スタイルはエディターと一緒に入ります。ビルドしないページでは `@najimu/ui/styles.css` のあとに `meguri/styles.css` を読み込みます。

## まだないもの

共同編集はまだありません。
