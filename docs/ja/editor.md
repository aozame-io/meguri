# エディターを組み込む

アプリからエディターに渡せるものと、受け取れるものの説明です。

- まず動かす: [はじめかた](start.md)
- props を全部見る: [エディターの props](props.md)
- エディターを出さずに図を読み書きする: [コードで図を扱う](code.md)

> `meguri` はまだ npm にありません。最初の版が出るまでは、このリポジトリの `packages/meguri` にあります。

```sh
bun add meguri@alpha @najimu/ui@0.2.1-alpha.11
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

- **開く**: `readDiagram` にファイルを渡すと、図になります。
- **保存する**: `writeDiagram` に図を渡すと、ファイルの中身になります。
- **編集を受け取る**: 図は変化しない値です。編集すると新しい値ができ、`onChange` に渡ります。呼ばれるのは元に戻せる操作 1 つにつき 1 回で、ドラッグの途中には呼ばれません。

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

### 「ファイル」メニューと上のバー

| prop                 | できること                                                                        |
| -------------------- | --------------------------------------------------------------------------------- |
| `onSave`             | 図の上での Ctrl+S（⌘S）と、「ファイル」メニューの「保存」で呼ばれる               |
| `onOpen`             | 「開く」で、端末のファイルの代わりに、アプリの方法でファイルを開く                |
| `fileItems`          | 「新規」など、アプリの項目をメニューに足す                                        |
| `name`               | ダウンロードするファイルの名前。`.drawio` などの拡張子は書かない                  |
| `barStart`、`barEnd` | 図の名前やアプリのボタンを、エディターのバーの左右に並べる。上のバーが 1 段で済む |

### 読めるファイルと、読めないとき

`readDiagram` には、ファイルの文字列か、ファイルそのもの（`Blob`）を渡します。開けるものは、[「ファイル」メニューから開けるファイル](files.md#開けるファイル)と同じです。SVG、PNG、HTML は、図のデータが入っているものだけを読めます。

読めないときは `DiagramError` を投げます。

- **もっと新しい版で作ったファイル**: `isNewer` が true です。ここで保存して中身が減らないように、まったく読み込みません。
- **`.vsd` や `.ppt` などの古い形式と、パスワード付きのファイル**: `isTooOld` が true です。
- **テキストの書き間違い**: `line` に行の番号が入ります。

### ファイルを端末に渡す

自分の `onSave` でファイルを渡すときは、`saveFile(file, name)` を使います。

```tsx file=src/SavedPlan.tsx
import { DiagramEditor, saveFile, writeDiagram } from 'meguri/react';

export const SavedPlan = () => (
  <DiagramEditor
    label="Plan"
    onSave={(diagram) => void saveFile(new Blob([writeDiagram(diagram, 'json')]), 'plan.megu')}
  />
);
```

- iPhone と iPad では、「"ファイル"に保存」のある共有シートが開きます。ホーム画面のアプリからはダウンロードできないためです。
- ボタンを押した直後に呼んでください。
- 共有シートを閉じたときは `false` を返します。

## 表示だけにする

`readOnly` を付けると、図を変えられなくなります。

```tsx file=src/Shown.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Shown({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Sign-in flow" diagram={diagram} readOnly />;
}
```

- **残るもの**: 拡大・縮小、全体図、検索、つながりをたどる、ページの切り替え、線の流れを止める、[寸法と CSS](design.md#寸法と-css)、ダウンロード。
- **図を動かさずに見せるだけのとき**: [`DiagramView`](workflow.md#どこまで進んだかを見せる) のほうがずっと軽く済みます。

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

- **`readOnly` も渡したとき**: この例のように、図は変えられず、コメントだけを書けます。
- **保存される場所**: 図のファイルです。どの形式でも残り、`onChange` に渡る図にも入ります。画像と印刷には出ません。
- **元に戻す**: コメントは変わりません。

::: warning 名前は確かめません
エディターは、渡された名前をそのまま使います。ファイルを持っている人は、中身を書き換えられます。誰が書いたかが大事なときは、保存する内容をサーバーで確かめてください。
:::

2 人が同時に書くと、それぞれのファイルに分かれます。エディターは 2 つを 1 つにまとめません。

## 大きさと言葉とテーマ

### 大きさ

高さは 640 ピクセルで、`className` で変えられます。幅に合わせて、次のように変わります。

| エディターの幅        | 変わること                                                        |
| --------------------- | ----------------------------------------------------------------- |
| 1040 ピクセルより狭い | 拡大・縮小や検索なども「ほかの道具」に入り、上のバーは 1 段のまま |
| 720 ピクセルより狭い  | 図形の一覧と書式のパネルが図の上に重なり、最初は閉じている        |

### 色と文字の大きさ

色は `UiProvider` に合わせます（`tokens={{ accent: '#5b5bd6' }}` など）。エディターの中の文字とボタンは、図を広く見せるために、まわりの Najimu の部品より小さくしてあります。`fontSize` と `controlHeight` では変わりません。

### 言葉

- **何もしないとき**: `UiProvider` に合わせて、英語、日本語、中国語になります。
- **エディター 1 つだけ変える**: `locale` で言語を決めます。
- **言葉を 1 つずつ変える**: `words={{ save: 'Publish' }}` のように書きます。

アプリには 3 つの言語の言葉が全部入ります。バンドラーの条件（conditions）に `meguri-one-language` を足すと、ブラウザーの言語のうち、言葉がある最初の 1 つだけを読みます。どれも無ければ英語です。圧縮後で約 45 KB 減ります。

```ts nocheck
// vite.config.ts
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  resolve: { conditions: ['meguri-one-language', ...defaultClientConditions] },
});
```

`Bun.build` では `conditions: ['meguri-one-language']` と書きます。

- ブラウザーだけで動き、ブラウザーの言語に合わせるアプリ向けです。`locale` や `UiProvider` でエディターの言葉は変わらなくなります。
- スクリプトのいちばん外側で `await` を使うので、2021 年より後のブラウザーが要ります。

### ダークテーマ

ダークテーマでは紙も暗くなります。図の色は、白い紙の上とほぼ同じくらい見分けられる色に変わります。白い塗りは暗く、黒い線は明るくなり、青は青のままです。

- **ファイルの色**: 変わりません。書式のパネルの色の欄にも、ファイルの色が出ます。
- **ダークテーマ用の色があるとき**: [色のスタイル](design.md#スタイル)や `.drawio` ファイルが持つ色を使います。
- **変わらないもの**: 背景がもともと暗いページと、画像の色。
- **紙を白いままにする**: `paper="white"` を渡します。使う人は、何も選んでいないときに「ダークテーマでも紙を白くする」を選べます。
- **ダウンロードと印刷**: いつも白い紙の色です。暗いページに載せる画像は、コードで[テーマを選んで作れます](code.md#svg-と-png)。

## マイ図形を保存する

使う人が登録した[自分の図形](shapes.md#自分で作った図形)は、アプリが保存しなければ、ページを閉じたときに消えます。保存するには次のように書きます。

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

会社のサービスのロゴなどを、図形の一覧に並べられます。`iconSets` で渡す集まりには、アイコン、囲み、その両方で作った構成を入れられます。

```tsx file=src/WithIconSet.tsx
import { DiagramEditor, type IconSet } from 'meguri/react';

const coin =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /></svg>';

const team: IconSet = {
  name: 'Our services',
  read: async () => [
    {
      kind: 'icon',
      id: 'pay',
      name: 'Payments',
      group: 'Services',
      uses: 'money',
      image: `data:image/svg+xml,${encodeURIComponent(coin)}`,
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

- **読み込み**: `read` は、使う人が一覧でその集まりを開くか、図形を探したときに初めて呼ばれます。
- **`.drawio` ファイルでも使う**: `inFiles` に、ファイルの中での名前の始まりを書きます。その名前のある図を開いたときにも使われます。
- **AWS のアイコン**: [`packages/aws-icons`](https://github.com/aozame-io/meguri/tree/main/packages/aws-icons) にあります。npm にはまだ出していません。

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

- **数式を描く**: 何も選んでいないときの書式のパネルに「数式」が出ます。描くかどうかは、ページごとに切り替えます。
- **読み込み**: 「数式」をオンにしたページを最初に開いたときです。圧縮して送ると約 550 KB です。
- **`formulas` を渡さないときと、読み込めないとき**: 書いたままの文字で表示します。

## 図の中に本物の画面を出す

図形のデータの `screen` に画面の名前を書いておき、`screens` で、その名前に当たる画面を返します。図形の中に、Storybook や Soroe のストーリー、アプリのページなどが出ます。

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

::: warning 名前をそのままアドレスにしない
名前はファイルに書かれているものです。よそから来たファイルには、どんなアドレスでも書けます。アプリの一覧から探してください。
:::

- **使う人が画面を選べるようにする**: `screenList` に `[{ name, title, group }]` の一覧を渡すと、書式のパネルに欄が出ます。`name` は `screens` に渡る名前です。
- **1 つのシナリオを目立たせる**: ファイルの `scenarios` の ID を `scenario` に渡すと、そのシナリオが通らない所が薄くなります。

## 部品集とカタログを渡す

### 部品集

[部品集](design.md#部品集ほかの図の部品を使う)は、ほかの図の部品を使うためのものです。`kits` で渡します。

```tsx file=src/WithKits.tsx
import { DiagramEditor, readDiagram } from 'meguri/react';

const parts = await readDiagram(await (await fetch('/parts.megu')).blob());

export default function WithKits() {
  return (
    <DiagramEditor label="Sign up" kits={[{ id: 'team', name: 'Team parts', diagram: parts }]} />
  );
}
```

- **図に入るとき**: 部品を 1 つ使うと、その部品集が図に入ります。
- **新しい版を渡したとき**: 部品集に「更新」のボタンが出ます。図をいつ新しくするかは、使う人が決めます。
- **`id`**: どの版でも同じにしてください。これで新しい版を見分けます。
- **図を読む回数**: 1 回だけにします。画面を描くたびに読まないでください。

### カタログ

[カタログ](design.md#カタログデザインシステムの本物のコンポーネントを使う)は、`openCatalog` で開いて `catalogs` で渡します。

```tsx file=src/WithCatalog.tsx
import { DiagramEditor, openCatalog } from 'meguri/react';

const parts = await openCatalog('https://aozame-io.github.io/soroe/demo/showcase/');

export default function WithCatalog() {
  return <DiagramEditor label="Checkout" catalogs={[parts]} defaultCatalogUrls={[]} />;
}
```

- **使う人がほかのカタログも開けるようにする**: `defaultCatalogUrls` か `catalogUrls` を渡すと、アドレスの欄が出ます。
- **読めるカタログがないとき**: `openCatalog` は `CatalogError` を投げます。理由は `problem` に入ります。

パソコンにあるカタログも開けるようにするには、`onCatalogFiles` を渡します。フォルダーと ZIP のボタンが出ます。

1. 受け取ったファイルを `copyOf` に渡して、カタログを探します。
2. 見つかったものを `openCopy` で開き、`catalogs` で渡します。
3. 次も使えるようにするなら、`copyOf` が返したものを IndexedDB に保存します。普通のデータなので、そのまま入ります。

使う人が「×」を押すと、`onCatalogRemove` が呼ばれます。

## Soroe のカタログで使う

アドオン `@meguri-dev/soroe-addon` を入れると、[Soroe](https://aozame-io.github.io/soroe/) のカタログにある `*.flow.json` が 1 つずつページになります。ページではこのエディターが開き、図形の中に本物のストーリーが出ます。

```ts nocheck
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

- **保存**: `soroe dev` で「保存」を押すと、図の変更とコメントがファイルに書き込まれます。書き出したカタログには保存先のサーバーが無いので、見るだけになります。
- **ファイルを探す場所**: `src/` の中です。ほかの場所にあるときは、`flowGlob` で指定します。
- **シナリオを選ぶ**: 図の上の欄で選びます。
- **ストーリーを開く**: 図の下に、すべての画面と遷移の一覧とリンクがあります。1 つの画面にストーリーがいくつかあれば、書き出したカタログでは、どれを出すかをここで選べます。
- **コンポーネントを置く**: 図形の隣の「アセット」に並びます。押すとページに置かれ、パネルで props を変えられます。変わるのは図のその場所だけで、ストーリーは元のままです。

### play 関数から作る図

ストーリーに play 関数がある部品では、ドキュメントのページの最後にも図が付きます。アドオンがストーリーを再生し、ページの見た目が変わるたびに 1 つの画面にします。線には、入力した文字と押したボタンが書かれます。

- **直す**: ほかの画面遷移図と同じように、編集、試し、コメントができます。
- **保存**: `Form.stories.tsx` なら `Form.plays.json` というように、ストーリーの隣のファイルに書き込まれます。
- **作り直したとき**: 図はページを開くたびに新しくなります。動かした場所、変えた名前、コメント、足したものは残り、消したものは戻りません。
- **書き出したカタログ**: プロジェクトのどのフォルダーに保存した図も入ります。プロジェクトの外にあるときは、`playsGlob` で場所を指定します。
- **props を変えられないもの**: play 関数の途中で止めた画面です。

画面の幅は 390 で、高さはストーリーに合わせて決まります。大きさを変えるときや図を出さないときは、部品の `parameters` に書きます。`preview.ts` に書くと、すべての部品に効きます。

```ts nocheck
parameters: { flow: { screen: { width: 1280, height: 800 } } } // or { flow: { disable: true } }
```

## ファイルの場所、文書、前の状態

- **`file`**: 図のファイルの場所。[AI に「ここ」と伝える](ai.md#ai-にここと伝える)ときにコピーされる文に入ります。
- **`follows`**: いま渡した `diagram` が、AI など、ほかのだれかがファイルを書き換えたものだと伝えます。開いているページ、拡大の割合、選んでいるものは変わらず、「元に戻す」でその変更も取り消せます。
- **`documentFolder`**: [図から作った文書](documents.md#図から文書を作る)を保存し、次に見つけるためのフォルダー。
- **`earlier`**: 図の前の状態。[変わった所](review.md#変わった所)のパネルが最初から開いて、違いが並びます。[アプリ](app.md#図の履歴)の履歴も、この形で表示しています。

## 大きな図

図形と線が合わせて 300 個以上あると、見えている所とそのまわりのものだけをページに置きます。全体図、検索、保存したファイルには、いつもすべてが入っています。

図形と線は GPU が描きます。数千個が一度に見えるときに、いちばん効きます。

- **使うもの**: WebGL 2 と、約 300 KB のプログラム。プログラムは要るときに読み込みます。
- **見た目**: 同じです。文字の位置だけが、最大で半ドットずれることがあります。
- **ブラウザーが SVG で描くとき**: プログラムを読み込むまでと、使えない環境です。本物の GPU が無い環境でも、数千個が見えているときのほかは SVG です。印刷とダウンロードも、いつも SVG から作ります。

::: tip 自分のテストで、図形の要素を探すとき
図形の要素は、ポインターのために、見えない形でページに残ります。300 個以上の図では、ポインターのまわりの要素だけがあります。先に、その図形が見える所まで表示を動かし、ポインターをその上に置いてください。
:::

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

WebAssembly を動かせないブラウザーは、1 行目と同じです。WebAssembly のプログラムはスクリプトの中に入っているので、別のファイルを置く必要はありません。

## サーバーで描くとき

最初の HTML をサーバーで作るアプリでも使えます。

| 部品                             | サーバーの HTML に入るもの                                           |
| -------------------------------- | -------------------------------------------------------------------- |
| `DiagramEditor`、`DiagramCanvas` | ボタンやパネルなどの枠だけ。図は、ブラウザーで動き始めてから出る     |
| `DiagramView`                    | 図も入る。文字の幅は見積もりで、ブラウザーでは画面に出る前に測り直す |

- **図を読む場所**: `localStorage` はサーバーにありません。[はじめかた](start.md)のように `localStorage` から読むときは、[開くと保存](#開くと保存)の例のように `useEffect` の中で読んでください。
- **スタイル**: バンドラーでアプリを作ると、エディターと一緒に入ります。ビルドしないページでは、`@najimu/ui/styles.css` のあとに `meguri/styles.css` を読み込みます。
- **画像だけが要るとき**: [コードで図を扱う](code.md)の関数を使います。

## まだないもの

何人かで同時に 1 つの図を直す機能は、まだありません。
