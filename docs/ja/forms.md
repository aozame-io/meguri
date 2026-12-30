# フォームと承認をアプリに組み込む

申請のアプリでは、使う人が自分でフォームを作り、だれが承認するかも決めます。このガイドでは、そのための 3 つの画面を `meguri` の部品で作ります。ドラッグで組み立てるフォーム、答えを入力する画面、そして申請が通る流れです。

> `meguri` はまだ npm にありません。部品はここで試せます。[フォームを作る](https://aozame-io.github.io/meguri/demo/catalog/?path=/story/diagrams-workflow--form-building)、[入力する](https://aozame-io.github.io/meguri/demo/catalog/?path=/story/diagrams-workflow--filling-in)、[承認の流れに通す](https://aozame-io.github.io/meguri/demo/workflow/)。

`DiagramEditor` には、専用のツールバーとパネルが付いています。ここでは、それらをアプリの側で作り、図の部分だけを借ります。

- `DiagramCanvas` は図の部分です。移動、選択、キーボードの操作、元に戻す機能が入っています。
- `StepButton` は、新しいものを図に置くボタンです。ドラッグでも、押すだけでも置けます。見た目は付いていません。
- `useCanvas` が、この 2 つとページのほかの部分をつなぎます。

どれも、ページに `@najimu/ui` や `UiProvider` がなくても動きます。

## フォームで聞けること

入力欄は、フォームの中に置いた[手順](workflow.md#手順は種類の付いた図形)です。どんな種類があるかはアプリが決め、描くのもアプリです。

```tsx file=fields.tsx
import { diagramFromForm, type StepKind, type WorkflowStep } from 'meguri/react';

const size = { width: 260, height: 84 };
export const FIELDS: readonly StepKind[] = [
  { name: 'text', title: 'Text', size },
  { name: 'number', title: 'Number', size },
  { name: 'long', title: 'Long text', size: { width: 260, height: 140 }, span: 2 },
];

export const blank = diagramFromForm([], { steps: FIELDS, columns: 2 });

/** A field as it is filled in, for the builder too. */
export function Field({ field }: { field: WorkflowStep }) {
  const asked = { name: field.id, required: field.data['required'] === 'yes' };
  return (
    <label className="field">
      {field.text}
      {field.kind === 'long' ? (
        <textarea {...asked} />
      ) : (
        <input {...asked} type={field.kind === 'number' ? 'number' : 'text'} />
      )}
    </label>
  );
}
```

- `size` は、新しい入力欄の大きさです。高さは、最初に置いたときのおおよその値で、そのあとは中身に合わせて決まります。幅はフォームが決めます。
- `span` は、新しい入力欄がフォームの `columns` のうち何列分を使うかです。省くと 1 列です。
- `diagramFromForm` が図を作ります。最初の引数には、もうある入力欄の一覧を渡せます。それぞれに `id` と `kind` が要り、`text`、`data`、`span` も付けられます。

## フォームを組み立てる

```tsx file=FormBuilder.tsx
import { DiagramCanvas, StepButton, useCanvas, type Diagram } from 'meguri/react';

import { Field, FIELDS } from './fields';

// Fields are not joined by lines
const workflow = { steps: FIELDS, joins: () => false };

type Props = { diagram: Diagram; onChange: (diagram: Diagram) => void };
export function FormBuilder({ diagram, onChange }: Props) {
  const canvas = useCanvas();
  const { chosen, change, remove, undo, canUndo } = canvas;
  return (
    <div style={{ display: 'grid', grid: '560px / 150px 1fr 240px' }}>
      <div>
        {FIELDS.map(({ name, title }) => (
          <StepButton key={name} canvas={canvas} kind={name}>
            {title}
          </StepButton>
        ))}
        <button type="button" disabled={!canUndo} onClick={undo}>
          Undo
        </button>
      </div>
      <DiagramCanvas
        label="The form"
        canvas={canvas}
        diagram={diagram}
        onChange={onChange}
        workflow={workflow}
        content={(field) => <Field field={field} />}
      />
      {chosen !== undefined && (
        <div key={chosen.id}>
          <label>
            Question
            <input
              value={chosen.text}
              onChange={(event) => change({ text: event.currentTarget.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={chosen.data['required'] === 'yes'}
              onChange={(event) =>
                change({ data: { required: event.currentTarget.checked ? 'yes' : undefined } })
              }
            />
            Has to be filled in
          </label>
          <button type="button" onClick={() => change({ span: 2 })}>
            As wide as the form
          </button>
          <button type="button" onClick={remove}>
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
```

- `content` で、アプリが入力欄を描きます。組み立てている間も、実際のフォームと同じ見た目になります。ここでは見るだけで、押すとその入力欄が選ばれます。
- 入力欄はドラッグで並べ替えられ、矢印キーでも動かせます。指では、少し長押ししてからドラッグします。ボタンを押すと、選んでいる入力欄の次に、何も選んでいなければ最後に入ります。
- `chosen` が、いま設定する入力欄です。`change` で `text`、`data`、`span` を変えます。データの値は文字列なので、一覧は行に分けるか `JSON.stringify` で書いてください。
- 入力欄の高さは、アプリが描いた中身に合わせて決まり、ほかの入力欄はその分ずれます。
- 画面よりずっと長いフォームは、横幅に合わせて上から見せます。
- タブレットを回転したときなど、図の場所の大きさが変わっても、見え方を合わせ直します。使う人が図を動かしたり拡大したりしたあとは、その見え方を変えません。
- フォームそのものは選べません。入力欄ごと動かしたり消したりする間違いが起きません。

保存には、[ほかの図](start.md#5-サーバーに保存する)と同じく `writeDiagram` を使います。

## グリッドと列

```tsx file=Bar.tsx
import type { Canvas } from 'meguri/react';

export function Bar({
  canvas: { grid, changeGrid, columns = 1, changeColumns },
}: {
  canvas: Canvas;
}) {
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={grid.shown}
          onChange={(event) => changeGrid({ shown: event.currentTarget.checked })}
        />
        Grid
      </label>
      <label>
        Grid size
        <select
          value={grid.size}
          onChange={(event) => changeGrid({ size: Number(event.currentTarget.value) })}
        >
          {[5, 10, 20, 40].map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
      <label>
        Columns
        <select
          value={columns}
          onChange={(event) => changeColumns(Number(event.currentTarget.value))}
        >
          {[1, 2, 3, 4].map((count) => (
            <option key={count}>{count}</option>
          ))}
        </select>
      </label>
    </>
  );
}
```

- `changeGrid` で、図の後ろのグリッドを出したり消したりでき、間隔も変えられます。グリッドが出ている間、動かしたものは線に揃います。フォームの入力欄の位置は、グリッドではなくフォームの列で決まります。
- `changeColumns` で、フォームの列の数を変えます。どちらも元に戻せて、図と一緒に保存されます。

## 入力してもらう

`formOf` は、列の数 `columns` と、並び順どおりの `fields` を返します。入力する画面はアプリのもので、部品も入力の確認もアプリで用意します。`meguri` は、答えを持たず、確認もしません。

```tsx file=Request.tsx
import { FormFields, formOf, type Diagram } from 'meguri/react';

import { Field } from './fields';

export function Request({ form }: { form: Diagram }) {
  const asked = formOf(form);
  return (
    <form
      action={async (data) => {
        const answers = Object.fromEntries(asked.fields.map(({ id }) => [id, data.get(id)]));
        await fetch('/api/requests', { method: 'POST', body: JSON.stringify(answers) });
      }}
    >
      <FormFields form={asked}>{(field) => <Field field={field} />}</FormFields>
      <button type="submit">Send</button>
    </form>
  );
}
```

- `FormFields` は、組み立てたとおりに入力欄を並べます。列の数は、フォーム自身の幅に合わせて変わります。720 px より狭いと 2 列まで、スマホのように 480 px より狭いと 1 列です。間隔は CSS の `--meguri-form-gap` で決めます。列が減っても、入力欄の幅の割合は変わりません。
- フォームをそのままの見た目で編集する画面を作るときは、`marks` で、全体を囲む要素と入力欄ごとの要素に属性を付けられます。ドラッグのライブラリが目印にする属性などに使います。
- 別の幅で切り替えたいときは、`columns` と入力欄ごとの `span` を使って、アプリの CSS で並べてください。
- 入力欄の `id` は、質問を書き直しても並べ替えても変わりません。答えは `id` で保存してください。
- `formOf` は、`@meguri-dev/core` から読み込めばサーバーでも動きます。送られてきた答えは、保存してあるフォームをもとに、サーバーで確かめてください。
- 申請ごとに、送ったときのフォームと流れも一緒に保存してください。あとで変えても、影響するのは新しい申請だけになります。

## だれが承認するか

流れも同じように作れます。条件の手順では、フォームの入力欄を選べます。

```tsx file=FlowBuilder.tsx
import {
  DiagramCanvas,
  formOf,
  StepButton,
  useCanvas,
  type Diagram,
  type StepKind,
} from 'meguri/react';

const STEPS: readonly StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator' },
  { name: 'condition', title: 'Condition', size: { width: 180, height: 64 } },
  { name: 'approval', title: 'Approval' },
];

type Props = { form: Diagram; flow: Diagram; onChange: (flow: Diagram) => void };
export function FlowBuilder({ form, flow, onChange }: Props) {
  const canvas = useCanvas();
  const { chosen, change } = canvas;
  const numbers = formOf(form).fields.filter(({ kind }) => kind === 'number');
  return (
    <div style={{ display: 'grid', grid: '560px / 150px 1fr 240px' }}>
      <div>
        {STEPS.map(({ name, title }) => (
          <StepButton key={name} canvas={canvas} kind={name}>
            {title}
          </StepButton>
        ))}
      </div>
      <DiagramCanvas
        label="The flow"
        canvas={canvas}
        diagram={flow}
        onChange={onChange}
        workflow={{ steps: STEPS }}
        content={({ kind, data }) =>
          kind === 'condition' ? (
            <p>{numbers.find(({ id }) => id === data['field'])?.text ?? 'Nothing chosen'}</p>
          ) : null
        }
      />
      {chosen !== undefined && 'kind' in chosen && chosen.kind === 'condition' && (
        <select
          aria-label="Which number"
          value={chosen.data['field'] ?? ''}
          onChange={(event) => change({ data: { field: event.currentTarget.value } })}
        >
          <option value="">Choose</option>
          {numbers.map(({ id, text }) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
```

- 線は、手順の横の矢印から引きます。どれをつなげるか、何がまだ足りないかは `joins` と `check` で決めます。見つかったものは `canvas.problems` に入ります。
- `workflowOf` で、サーバーで流れを動かすための手順と線が取れます。
- `DiagramView` で、[申請がどこまで進んだか](workflow.md#どこまで進んだかを見せる)を見せられます。

## `DiagramCanvas` の項目

| prop             | 型                                                  | 説明                                                                                                                       |
| ---------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `label`          | `string`                                            | 何の図かを短く書いた、読み上げソフト向けの名前                                                                             |
| `canvas`         | `Canvas`                                            | `useCanvas` の返す値                                                                                                       |
| `diagram`        | `Diagram`                                           | 図。アプリが持つとき                                                                                                       |
| `defaultDiagram` | `Diagram`                                           | 最初の図。キャンバスに持たせるとき                                                                                         |
| `onChange`       | `(diagram: Diagram) => void`                        | 編集されたときに呼ばれる                                                                                                   |
| `onSave`         | `(diagram: Diagram) => void`                        | 図の上で Ctrl+S か ⌘S が押されたときに呼ばれる                                                                             |
| `workflow`       | `WorkflowRules`                                     | 手順や入力欄の種類と、`joins`、`check`。[ワークフローのガイド](workflow.md#つなげる手順と直すところを決める)と同じ         |
| `content`        | `(step: WorkflowStep) => ReactNode`                 | 手順の場所にアプリが描くもの。`null` を返すと、図形のまま                                                                  |
| `screens`        | `Screens`                                           | 図の中の本物の画面。エディターと同じ                                                                                       |
| `readOnly`       | `boolean`                                           | 見るだけで、変更はできない                                                                                                 |
| `movesOnly`      | `boolean`                                           | 位置だけを変えられる。図形を動かす、線を曲げる、線を同じ図形の別の辺につなぐ、だけができ、追加、文字の変更、削除はできない |
| `paper`          | `'theme' \| 'white'`                                | ページのテーマに合わせた色か、白い紙か                                                                                     |
| `words`          | `{ help?: string; typing?: string; back?: string }` | 読み上げソフトに伝える文と、`back` は図が画面の外に出たときに戻るボタンの文字。アプリの言語で渡す。省くと英語              |
| `className`      | `string`                                            | ページの中での配置に使う。高さは、囲んでいる要素と同じになる                                                               |

### `useCanvas` が返すもの

| 項目                                     | 説明                                                                                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `chosen`                                 | 選ばれている手順か線。1 つだけのときに入る。線には `kind` が無い                                                                                                   |
| `problems`                               | `check` で見つかったもの                                                                                                                                           |
| `change(change)`                         | 選んだものの `text`、`data`、`span` を変える                                                                                                                       |
| `choose(id)`                             | 手順か線を選び、見える位置へ動かす。何も渡さないと、選択を外す                                                                                                     |
| `add(kind)`                              | 新しい手順を置く。`StepButton` を押したときと同じ                                                                                                                  |
| `remove()`                               | 選んだものを消す                                                                                                                                                   |
| `undo()`, `redo()`, `canUndo`, `canRedo` | 元に戻す、やり直す                                                                                                                                                 |
| `grid`, `changeGrid(change)`             | 図の後ろのグリッド。`shown` が表示、`size` が間隔                                                                                                                  |
| `columns`, `changeColumns(columns)`      | フォームの列の数                                                                                                                                                   |
| `fit()`                                  | 図の全体を見せる                                                                                                                                                   |
| `diagram()`                              | いまの図                                                                                                                                                           |
| `stage`                                  | エディターでできる、ほかのすべて。[`@meguri-dev/core`](https://github.com/aozame-io/meguri/tree/main/packages/core) と同じもの。図がページに出るまでは `undefined` |

### `StepButton` に渡すもの

| prop        | 説明                                                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `canvas`    | `useCanvas` の返す値                                                                                                                   |
| `kind`      | 手順の種類の名前                                                                                                                       |
| `children`  | ボタンの中身                                                                                                                           |
| `className` | 見た目と配置に使う                                                                                                                     |
| `onPress`   | 押したときに、手順を入れる代わりにすること。先にどんな手順かを見せるときなどに使い、`add(kind)` で入れる。ドラッグで置くのは変わらない |
