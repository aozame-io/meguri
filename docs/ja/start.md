# はじめかた

自分の React のアプリに、図のエディターを 5 分ほどで入れます。図を開いて、直したものを保存できるところまで進めます。

> `meguri` はまだ npm にありません。この手順は、最初の版が出てから使えます。それまでは[試せる見本](examples.md)で触れます。

## 1. アプリ

自分のアプリがあれば、それを使います。新しく作るときは、次のとおりです。

```sh
bun create vite my-app --template react-ts
cd my-app
```

## 2. パッケージ

```sh
bun add meguri@alpha @najimu/ui@0.2.1-alpha.11   # or npm i, pnpm add, yarn add
```

`meguri` には `@alpha` を付けます。まだ試しの版しかありません。エディターは、上に書いた版の `@najimu/ui` だけで動きます。番号を書かないと、別の版が入ります。アプリでほかの `@najimu` のパッケージも使うときは、同じ版にそろえてください。

## 3. エディター

次を `src/Plan.tsx` に書きます。最初の図はテキストから作り、2 回目からは保存した図を開きます。

```tsx file=src/Plan.tsx
import {
  DiagramEditor,
  diagramFromText,
  readDiagram,
  writeDiagram,
  type Diagram,
} from 'meguri/react';
import { use } from 'react';

const FIRST = `flowchart LR
  cart[Cart] --> paid{Paid?}
  paid -- yes --> sent([Sent])
  paid -- no --> cart`;

// Kept in this browser. To keep it on your server, change these two
async function load(): Promise<Diagram> {
  const kept = localStorage.getItem('plan');
  return kept === null ? diagramFromText(FIRST) : readDiagram(kept);
}
function save(diagram: Diagram): void {
  localStorage.setItem('plan', writeDiagram(diagram));
}

const loaded = load();

export default function Plan() {
  return <DiagramEditor label="Order" defaultDiagram={use(loaded)} onSave={save} />;
}
```

`src/App.tsx` で表示します。`UiProvider` はアプリ全体を 1 回だけ囲みます。明るいテーマと暗いテーマ、言葉がエディターに伝わります。

```tsx file=src/App.tsx
import { UiProvider } from '@najimu/ui/react';

import Plan from './Plan';

export default function App() {
  return (
    <UiProvider theme="system">
      <Plan />
    </UiProvider>
  );
}
```

## 4. 試す

`bun run dev` でエディターが出ます。図形を動かして Ctrl+S（Mac は ⌘S）を押し、ページを読み直します。図形は動かした場所に残っています。

::: tip エディターの幅が狭いとき
Vite で作ったばかりのアプリは、幅が 1126 ピクセルまでになっています。`src/index.css` の `#root` の決まりを消すと、画面いっぱいに広がります。
:::

## 5. サーバーに保存する

`writeDiagram` は図をテキストにし、`readDiagram` はそれを図に戻します。どこに置くかは自由です。`GET` と `PUT` に答える URL があれば、2 つの関数は次のようになります。

```ts nocheck
async function load(): Promise<Diagram> {
  const answer = await fetch('/api/plan');
  return answer.status === 404 ? diagramFromText(FIRST) : readDiagram(await answer.text());
}
async function save(diagram: Diagram): Promise<void> {
  const answer = await fetch('/api/plan', { method: 'PUT', body: writeDiagram(diagram) });
  if (!answer.ok) alert('This could not be saved. Please try again.');
}
```

## 次に読むもの

- **見るだけにする:** エディターに `readOnly` を付けるか、[エディターなしで絵にします](code.md#エディターなしで絵にする)。
- **`.drawio` ファイル:** `readDiagram` でそのまま開けます。詳しくは[開くと保存](editor.md#開くと保存)にあります。
- **承認など、アプリが動かす流れ:** [アプリのワークフロー](workflow.md)。
- **使う人が自分で作るフォームや、自分の画面に図だけを置きたいとき:** [フォームと承認をアプリに組み込む](forms.md)。
- **Preact:** `meguri/preact` から import します。props は同じです。
- **高さを変える:** `className` で変えるまで、エディターの高さは 640 ピクセルです。
- **最初の HTML をサーバーで作るアプリ:** 図はブラウザーで読みます。[サーバーで描くとき](editor.md#サーバーで描くとき)に説明があります。
- **全部入りの小さいアプリ:** [`examples/react`](https://github.com/aozame-io/meguri/tree/main/examples/react)
