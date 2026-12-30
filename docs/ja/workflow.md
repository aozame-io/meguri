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
| `size`  | 新しい手順の大きさ（`width` と `height`）。省くと文字に合わせる                                        |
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

`direction: 'down'` にすると、上から下へ進む図になります。

次のときは `DiagramError` を投げます。

- **同じ id が 2 つあるとき**: 手順と線も、同じ id を使えません。データベースで両方に番号を振っているなら、`line-1` のように片方の前に何か付けてください。
- **線の先の手順が無いとき**。
- **データの名前に空白があるとき**: ファイルに書けないためです。

## エディターにアプリの手順だけを出す

`workflow` を渡すと、エディターがアプリのワークフロー専用になります。図形の一覧にはアプリの手順だけが並び、手順の横の矢印を押すと次の手順が足されます。パネルには、選んだ手順についてアプリが聞きたいことの欄が出ます。

```tsx file=Flow.tsx
import { DiagramEditor, type WorkflowOptions } from 'meguri/react';

import { first } from './first';
import { save } from './save';
import { STEPS } from './steps';

const workflow: WorkflowOptions = {
  steps: STEPS,
  settings: (chosen, change) =>
    'kind' in chosen && chosen.kind === 'approval' ? (
      <label>
        Who approves
        <select
          value={chosen.data['approver']}
          onChange={(event) => change({ data: { approver: event.currentTarget.value } })}
        >
          <option value="">Nobody yet</option>
          <option value="lead">Team lead</option>
          <option value="director">Director</option>
        </select>
      </label>
    ) : null,
};

export function Flow() {
  return (
    <DiagramEditor
      label="Expenses"
      defaultDiagram={first}
      workflow={workflow}
      onSave={(diagram) => {
        void save(diagram);
      }}
    />
  );
}
```

- `settings` は、選んだ手順か、手順をつなぐ線を受け取ります。線には `kind` がありません。返したものがそのままパネルに出るので、使っているフレームワークの好きな欄を置けます。`null` を返すと、設定する項目がないことがパネルに出ます。
- `change` は、名前を挙げた `data` だけを変えます。`text` も変えられます。挙げなかったデータは残り、`undefined` を渡すと消えます。1 つの欄に続けて打った文字は、1 回で元に戻せます。
- データはファイルの中と同じく文字列です。数や一覧は、`JSON.stringify` などで文字列にして入れてください。
- `settings` を渡さないと、種類が持つデータごとに文字の欄が出ます。欄の名前はデータの名前です。
- ペン、テキストからの挿入、ひな形は出ません。
- 一覧から選べなくなるだけで、ほかの図形がファイルに入るのを防ぐものではありません。貼り付けたものや別の場所で描いたものは残り、手順としては数えません。

ツールバーやパネルをアプリの側で作りたいとき、使う人にフォームも作ってもらいたいときは、[フォームと承認をアプリに組み込む](forms.md)を読んでください。

## つなげる手順と、直すところを決める

`workflow` の `steps` と並べて `joins` と `check` を渡します。エディターは `joins` の決まりを守り、`check` が見つけたことを表示します。

```ts file=rules.ts
import type { WorkflowOptions } from 'meguri/react';

/** Nothing goes into a request, and nothing on from the end. */
export const joins: WorkflowOptions['joins'] = (from, to) =>
  from.kind !== 'end' && to.kind !== 'request';

export const check: WorkflowOptions['check'] = ({ steps, lines }) => [
  ...(steps.some(({ kind }) => kind === 'end') ? [] : [{ text: 'The flow has no end.' }]),
  ...steps
    .filter(({ id, kind }) => kind !== 'end' && !lines.some(({ from }) => from === id))
    .map(({ id, text }) => ({ on: id, text: `Nothing comes after “${text}”.` })),
  ...lines
    .filter(({ from, to }) => from === undefined || to === undefined)
    .map(({ id }) => ({ on: id, text: 'This line ends at no step.' })),
];
```

- `joins` は、ある手順から別の手順へ線を引いてよいかを答えます。線を引いている間、つなげない手順には赤い枠が付き、そこで離すと線はできません。手順の横の矢印で足されるのは、次に来てよい手順だけです。次に何も来られない手順には、矢印が出ません。まだ作っていない手順についても聞かれます。そのときの `id` は `''` です。
- `check` は、編集のたびに、いま見ているページのワークフローを `workflowOf` と同じ形で受け取ります。見つけたことは `text` に書き、`on` に手順か線の id を入れると、図の上のその場所に印が付きます。何も選んでいないときはパネルに一覧が出て、押すとその場所へ移ります。
- どちらも、間違った図の保存は止めません。途中のまま保存することも多いからです。貼り付けた図や、決まりができる前に描いた図は、`joins` に合わないこともあります。ワークフローを動かす前に、サーバーでも `check?.(workflowOf(diagram))` で確かめてください。

## どこまで進んだかを見せる

`DiagramView` は図を見せるだけの部品です。`states` を渡すと、手順がそれぞれの状態に合わせた見た目になります。

```tsx file=Progress.tsx
import { DiagramView, readDiagram, type StepState } from 'meguri/react';
import { use, useMemo } from 'react';

type State = 'done' | 'waiting' | 'sentBack';
const LOOKS: Record<State, StepState> = {
  done: { fill: '#d5e8d4', stroke: '#2d7600', says: 'Approved' },
  waiting: { fill: '#fff2cc', stroke: '#9a6700', strokeWidth: 3, says: 'Waiting' },
  sentBack: { fill: '#f8cecc', stroke: '#b0201a', dash: [4, 3], says: 'Sent back' },
};

type Props = {
  /** The saved drawing, once: another promise would load it again. */
  drawing: ReturnType<typeof readDiagram>;
  /** From what runs the flow, by the ids of the steps. */
  states: Record<string, State>;
};
export function Progress({ drawing, states }: Props) {
  const looks = useMemo(
    () => Object.fromEntries(Object.entries(states).map(([id, state]) => [id, LOOKS[state]])),
    [states],
  );
  return <DiagramView label="Expenses of June" diagram={use(drawing)} states={looks} />;
}
```

- 状態には `fill`、`stroke`、`strokeWidth`、`dash`、`opacity` のうち変えたいものと、`says` を書きます。`says` は、手順の文字の下に出る短い言葉です。色を見分けにくい人もいて、読み上げソフトは色を伝えないので、省かないでください。線にも id があり、同じように状態を渡せます。
- 図は、ページの中の 1 枚の絵になります。これだけを使うページには、エディターが入りません。圧縮したスクリプトは、React のほかに約 190 KB、`readDiagram` も使うと約 270 KB です。エディターは約 600 KB で、ほかにスタイルも要ります。`DiagramView` にはスタイルも `UiProvider` も要りません。
- サーバーで作る最初の HTML にも図が入ります。文字の幅はサーバーでは見積もりで、ブラウザーでは画面に出る前に測り直します。
- 幅は置いた場所いっぱいに広がり、元の大きさより大きくはなりません。横に長い図をスマホで見せるときは、`overflow-x: auto` を付けた要素に入れ、`className` で `min-width` を付けてください。
- 色はページの `color-scheme` に従い、ダークテーマでは暗い色になります。`paper="white"` を渡すと、いつも白い紙の上に出ます。
- 大きな図を動かしながら見せたいときは、代わりに `<DiagramEditor readOnly />` を使います。メールや PDF に載せるときは、`withStates(diagram, states)` で状態を付けた図を作り、`drawPng` か `drawSvg` に渡します。

| Prop        | 型                             | 内容                                                          |
| ----------- | ------------------------------ | ------------------------------------------------------------- |
| `label`     | `string`                       | 何の図かを短く書いた言葉。読み上げに使います                  |
| `diagram`   | `Diagram`                      | 図                                                            |
| `page`      | `number`                       | 何ページ目か。0 から数えます。省くと最初のページ              |
| `states`    | `StepStates`                   | 手順と線の状態を、id ごとに                                   |
| `onPress`   | `(step: WorkflowStep) => void` | 手順が押されたとき。渡すと、手順の 1 つずつがボタンになります |
| `paper`     | `'theme' \| 'white'`           | ページのテーマに合わせた色か、白い紙か。省くと `theme`        |
| `className` | `string`                       | ページの中での置き方に使います                                |

### 手順が押されたとき

`onPress` を渡すと、どの手順が押されたかがアプリに届きます。誰がいつ承認したかを出すときなどに使います。

```tsx file=Pressed.tsx
import { DiagramView, type Diagram, type WorkflowStep } from 'meguri/react';
import { useState } from 'react';

export function Pressed({ diagram }: { diagram: Diagram }) {
  const [step, setStep] = useState<WorkflowStep>();
  return (
    <>
      <DiagramView label="Expenses of June" diagram={diagram} onPress={setStep} />
      <p role="status">
        {step === undefined ? '' : `${step.text}: ${step.data['approver'] ?? ''}`}
      </p>
    </>
  );
}
```

- 届くのは、`workflowOf` が返すものと同じ手順です（`id`、`kind`、`text`、`data`、`box`）。手順の中に置いたアイコンなどを押しても、その手順として届きます。
- 手順の 1 つずつがボタンになります。Tab キーで順に移り、Enter キーかスペースキーで押せます。読み上げソフトは、手順の文字と `says` を読みます。状態が変わっても、フォーカスは同じ手順に残ります。
- 線はボタンになりません。ボタンの中にリンクは置けないので、手順に付いたリンクは外れます。
- `onPress` を渡さなければ 1 枚の絵のままで、Tab キーも止まりません。

## 自分のデータのグラフ

`diagramFromChart` は、アプリの数字から、グラフ 1 つの図を作ります。ダッシュボードなどに使えます。

```tsx file=chart.tsx
import { diagramFromChart, DiagramView } from 'meguri/react';

const chart = diagramFromChart(
  {
    as: 'bar',
    series: ['Sum'],
    rows: [
      { label: 'Travel', values: [440] },
      { label: 'Books', values: [120] },
    ],
  },
  { width: 480, height: 240 },
);

export const Expenses = () => (
  <DiagramView label="Expenses: travel 440, books 120" diagram={chart} />
);
```

- **グラフの種類**: `as` に `column`、`bar`、`line`、`pie` のどれかを書きます。
- **大きさ**: ページの上での大きさを渡してください。縮めて表示すると、文字が読みにくくなります。
- **無い数字**: `undefined` にします。0 とは別のものです。

## 全部入りの見本

[`examples/workflow`](https://github.com/aozame-io/meguri/tree/main/examples/workflow) は、ここまでの内容をまとめた小さい React アプリです。申請を 1 段ずつ承認でき、その流れを変えるエディターは、開いたときにだけ読み込みます。
