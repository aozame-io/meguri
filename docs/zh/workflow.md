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

设为 `direction: 'down'` 时，流程从上往下走。以下情况会抛出 `DiagramError`：两个 id 相同；线所连的步骤不存在；数据的名称里有空格（文件无法保存）。步骤和线共用一套 id：如果数据库里两者都用数字编号，请在其中一种前面加上前缀，例如 `line-1`。
