# アプリのワークフロー

承認のような流れを動かすアプリには、絵だけでは足りません。どんな手順があり、だれが受け持ち、次にどこへ進むのかも要ります。このガイドでは、そうした流れを `meguri` でアプリに組み込みます。

> `meguri` はまだ npm にありません。エディターをアプリに入れる方法は、[はじめかた](start.md)にあります。

## 手順は、種類の付いた図形

流れに使う手順の種類は、アプリが決めます。図の中の手順は、データの `step` に種類の名前が入った図形です。メモや枠など、ほかのものは見るためだけにあります。

```ts file=steps.ts
import type { StepKind } from 'meguri/react';

export const STEPS: readonly StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator', look: { fill: '#dae8fc' } },
  { name: 'approval', title: 'Approval', data: { approver: '' } },
  { name: 'condition', title: 'Condition', shape: 'rhombus', look: { fill: '#fff2cc' } },
  { name: 'notice', title: 'Notice', shape: 'document' },
  { name: 'end', title: 'Done', shape: 'terminator' },
];
```

| 項目    | 説明                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------ |
| `name`  | ファイルに書かれる種類の名前。あとから変えない                                                         |
| `title` | 種類の呼び名。新しい手順には、この文字が入る                                                           |
| `shape` | 形。`rectangle`、`roundedRectangle`、`terminator`、`rhombus`、`document`、`ellipse` など。省くと長方形 |
| `look`  | `fill`、`stroke`、`strokeWidth`、`dash`                                                                |
| `data`  | 新しい手順が持つデータ                                                                                 |

種類の見た目をあとで変えても、もう図にある手順の見た目は変わりません。

## 図からアプリのデータへ

`workflowOf` は、ページにある手順と、手順をつなぐ線を返します。流れを動かす側にはこのデータを、次の編集のためには図そのものを、並べて保存します。

```ts file=save.ts
import { workflowOf, writeDiagram, type Diagram } from 'meguri/react';

export async function save(diagram: Diagram): Promise<void> {
  const { steps, lines } = workflowOf(diagram);
  await fetch('/api/flows/expense', {
    method: 'PUT',
    body: JSON.stringify({ drawing: writeDiagram(diagram), steps, lines }),
  });
}

/** The steps that come after one. */
export function after(diagram: Diagram, id: string): string[] {
  const { lines } = workflowOf(diagram);
  return lines.flatMap(({ from, to }) => (from === id && to !== undefined ? [to] : []));
}
```

- 手順には `id`、`kind`（種類）、`text`、`data` と、ページの中の場所を表す `box` があります。
- 線には、`from`（出る手順）と `to`（入る手順）の id、`text`、`data` があります。手順につながっていない側は `undefined` です。どの手順にもつながっていない線は入りません。
- id は、図形があるかぎり変わりません。保存したファイルでも同じです。
- `workflowOf(diagram, 1)` は 2 ページ目のものを返します。

`@meguri-dev/core` から使えば、サーバーでも動きます。ブラウザーから届いた値をそのまま信じずに、サーバーで図から読み直せます。

## アプリのデータから図へ

`diagramFromWorkflow` は、アプリがもう持っている手順と線から図を作ります。`box` の無い手順があれば、全部の場所を線のつながりから決めます。

```ts file=first.ts
import { diagramFromWorkflow } from 'meguri/react';

import { STEPS } from './steps';

export const first = diagramFromWorkflow(
  {
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', text: 'Team lead', data: { approver: 'lead' } },
      { id: 'large', kind: 'condition', text: 'Over 1,000?' },
      { id: 'director', kind: 'approval', text: 'Director', data: { approver: 'director' } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { from: 'start', to: 'lead' },
      { from: 'lead', to: 'large' },
      { from: 'large', to: 'director', text: 'Yes' },
      { from: 'large', to: 'done', text: 'No' },
      { from: 'director', to: 'done' },
    ],
  },
  { steps: STEPS },
);
```

`direction: 'down'` にすると、上から下へ進む図になります。次のときは `DiagramError` を投げます。同じ id が 2 つあるとき、線の先の手順が無いとき、データの名前に空白があるとき（ファイルに書けないため）です。id は手順と線を合わせて 1 つずつです。データベースで両方に番号を振っているなら、`line-1` のように片方の前に何か付けてください。
