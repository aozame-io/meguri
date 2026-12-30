# 应用中的工作流

运行审批等流程的应用，只有一张图是不够的：还要知道有哪些步骤、每一步由谁负责、接下来走到哪里。本指南介绍如何用 `meguri` 把这样的流程放进应用。

> `meguri` 还没有发布到 npm。如何把编辑器放进应用，请看[快速开始](start.md)。

## 步骤是带有种类的图形

流程由哪些种类的步骤组成，由应用决定。在图中，步骤就是数据 `step` 里写着种类名称的图形。便笺、边框等其他内容只供查看。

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

| 项目    | 说明                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------ |
| `name`  | 写进文件的种类名称，以后不要更改                                                                       |
| `title` | 种类的叫法，也是新步骤上的文字                                                                         |
| `shape` | 形状：`rectangle`、`roundedRectangle`、`terminator`、`rhombus`、`document`、`ellipse` 等。省略时为矩形 |
| `size`  | 新步骤的大小（`width` 和 `height`）。省略时按文字决定                                                  |
| `look`  | `fill`、`stroke`、`strokeWidth`、`dash`                                                                |
| `data`  | 新步骤带有的数据                                                                                       |

以后更改种类的外观时，图中已有步骤的外观不变。

## 从图到应用的数据

`workflowOf` 返回一页中的步骤以及它们之间的线。请把这些数据保存给运行流程的部分使用，同时保存图本身，以便下次编辑。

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

- 步骤有 `id`、`kind`（种类）、`text`、`data`，以及表示页面位置的 `box`。
- 线有起点步骤 `from` 和终点步骤 `to` 的 id，也有 `text` 和 `data`。没有连到步骤的一端是 `undefined`。两端都没有连到步骤的线不包括在内。
- 只要图形还在，id 就不变，在保存的文件里也一样。
- `workflowOf(diagram, 1)` 返回第二页的内容。

从 `@meguri-dev/core` 导入时，它也能在服务器上运行，因此服务器可以自己从图中读取，不必相信浏览器送来的值。

## 从应用的数据到图

`diagramFromWorkflow` 用应用已有的步骤和线生成一张图。只要有步骤没有 `box`，所有步骤的位置都按线的连接来决定。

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

设为 `direction: 'down'` 时，流程从上往下走。

以下情况会抛出 `DiagramError`：

- **两个 id 相同**：步骤和线共用一套 id。如果数据库里两者都用数字编号，请在其中一种前面加上前缀，例如 `line-1`。
- **线所连的步骤不存在**。
- **数据的名称里有空格**：文件无法保存。

## 编辑器中只显示应用的步骤

传入 `workflow` 后，编辑器就专用于应用的工作流。图形列表中只有应用的步骤，按步骤旁边的箭头会添加下一个步骤，面板中显示应用需要了解的所选步骤的信息。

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

- `settings` 接收所选的步骤，或步骤之间所选的线。线没有 `kind`。返回的内容直接显示在面板中，可以使用所用框架的任何输入控件。返回 `null` 时，面板会说明没有可设置的内容。
- `change` 只更改指定名称的 `data`，也可以更改 `text`。未指定的数据保持不变，传入 `undefined` 则删除该项。在一个输入框中连续输入的内容，撤销一次即可恢复。
- 数据与文件中一样是文本。数字或列表请用 `JSON.stringify` 等方法转换为文本。
- 不传 `settings` 时，该种类的每项数据都有一个文本输入框，以数据的名称命名。
- 画笔、从文本插入和模板不会显示。
- 这只是限制了列表，并不会阻止其他图形进入文件。粘贴的内容或在别处绘制的内容会保留，但不算作步骤。

如果想由应用提供工具栏和面板，或让用户自己制作表单，请阅读[应用中的表单与审批](forms.md)。

## 规定哪些步骤可以连接，以及检查错误

在 `workflow` 中与 `steps` 一起传入 `joins` 和 `check`。编辑器遵守 `joins` 的规则，并显示 `check` 找到的问题。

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

- `joins` 回答是否可以从一个步骤向另一个步骤画线。画线时，不能连接的步骤会显示红框，在那里松开则不会生成线。步骤旁边的箭头只会添加允许接在后面的步骤；后面不能接任何步骤时，不显示箭头。对于尚未创建的步骤也会询问，此时 `id` 为 `''`。
- `check` 在每次编辑后接收当前页面的工作流，形式与 `workflowOf` 相同。把发现的问题写在 `text` 中，在 `on` 中填入步骤或线的 id，图上的对应位置就会出现标记。没有选中任何内容时，面板会列出所有问题，点按即可跳转到该处。
- 两者都不会阻止保存有错误的图，因为工作流常常会在未完成时保存。粘贴的内容，或在制定规则之前绘制的内容，也可能不符合 `joins`。运行工作流之前，请在服务器上也用 `check?.(workflowOf(diagram))` 检查。

## 显示进行到哪一步

`DiagramView` 只用于显示图。传入 `states` 后，每个步骤会按各自的状态显示。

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

- 状态中可以写 `fill`、`stroke`、`strokeWidth`、`dash`、`opacity` 中需要更改的项，以及 `says`。`says` 是显示在步骤文字下方的一两个词。有些人难以分辨颜色，屏幕阅读器也不会读出颜色，所以请不要省略。线也有 id，同样可以传入状态。
- 图会成为页面中的一张图片。只使用它的页面不会加载编辑器：除 React 之外，压缩后的脚本约 190 KB，加上 `readDiagram` 约 270 KB；而编辑器约 600 KB，还需要样式。`DiagramView` 既不需要样式，也不需要 `UiProvider`。
- 服务器生成的首个 HTML 中也包含图。文字宽度在服务器上是估算的，在浏览器中会于显示之前重新测量。
- 宽度会占满所在位置，但不超过原始大小。在手机上显示较宽的图时，请放入带有 `overflow-x: auto` 的元素，并通过 `className` 设置 `min-width`。
- 颜色跟随页面的 `color-scheme`，在深色主题中会变为深色。`paper="white"` 则始终显示在白纸上。
- 需要移动查看大图时，请改用 `<DiagramEditor readOnly />`。用于邮件或 PDF 时，先用 `withStates(diagram, states)` 得到带有状态的图，再传给 `drawPng` 或 `drawSvg`。

| Prop        | 类型                           | 说明                                         |
| ----------- | ------------------------------ | -------------------------------------------- |
| `label`     | `string`                       | 用几个词说明这是什么图，供屏幕阅读器使用     |
| `diagram`   | `Diagram`                      | 图                                           |
| `page`      | `number`                       | 第几页，从 0 开始。省略时为第一页            |
| `states`    | `StepStates`                   | 各步骤和线的状态，以 id 为键                 |
| `onPress`   | `(step: WorkflowStep) => void` | 步骤被按下时。传入后，每个步骤都是按钮       |
| `paper`     | `'theme' \| 'white'`           | 使用页面主题的颜色，或白纸。省略时为 `theme` |
| `className` | `string`                       | 用于在页面中的布局                           |

### 按下步骤时

传入 `onPress` 后，应用会得知哪个步骤被按下，例如用来显示谁在何时批准。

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

- 收到的步骤与 `workflowOf` 返回的相同：`id`、`kind`、`text`、`data`、`box`。按下步骤中的图标等内容，也算按下该步骤。
- 每个步骤都会成为按钮：用 Tab 键依次移动，用 Enter 键或空格键按下，屏幕阅读器会读出步骤的文字和 `says`。状态改变后，焦点仍留在同一步骤上。
- 线不会成为按钮。按钮中不能包含链接，因此步骤上的链接会被去掉。
- 不传 `onPress` 时，图仍只是一张图片，Tab 键也不会停留。

## 用自己的数据绘制图表

`diagramFromChart` 根据应用的数据生成只含一个图表的图，例如用于仪表板。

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

- **图表的种类**：`as` 可以是 `column`、`bar`、`line` 或 `pie`。
- **尺寸**：请传入它在页面上的实际尺寸。缩小显示会让文字难以阅读。
- **缺少的数值**：用 `undefined` 表示，它与 0 不同。

## 完整示例

[`examples/workflow`](https://github.com/aozame-io/meguri/tree/main/examples/workflow) 是包含以上全部内容的小型 React 应用：可以逐步审批一份申请，用来修改流程的编辑器只在打开时才加载。
