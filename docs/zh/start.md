# 快速开始

大约五分钟，把绘图编辑器放进自己的 React 应用：打开一张图，并保存修改。

> `meguri` 还没有发布到 npm。第一个版本发布之后，这些步骤才能使用。在此之前，可以[在线试用](examples.md)。

## 1. 应用

使用自己的应用。要新建一个时：

```sh
bun create vite my-app --template react-ts
cd my-app
```

## 2. 安装包

```sh
bun add meguri@alpha @najimu/ui@0.2.1-alpha.11   # or npm i, pnpm add, yarn add
```

`meguri` 要写 `@alpha`，因为目前只有试用版。编辑器只能与上面写明版本的 `@najimu/ui` 配合使用，不写版本号会装上别的版本。如果应用还用了其他 `@najimu` 包，请使用相同的版本。

## 3. 编辑器

把下面的代码写进 `src/Plan.tsx`。第一张图由文本生成，之后打开的是保存过的图。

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

在 `src/App.tsx` 中显示它。`UiProvider` 只需在整个应用外面包一次，它把浅色或深色主题以及语言传给编辑器。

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

## 4. 试一试

运行 `bun run dev` 就能看到编辑器。移动一个图形，按 Ctrl+S（Mac 上是 ⌘S），再重新加载页面：图形仍在移动后的位置。

::: tip 编辑器比较窄时
用 Vite 新建的应用，宽度最多为 1126 像素。删除 `src/index.css` 中的 `#root` 规则，编辑器就会占满整个页面。
:::

## 5. 保存到服务器

`writeDiagram` 把图变成文本，`readDiagram` 再把它读回来。放在哪里由你决定。如果有一个能响应 `GET` 和 `PUT` 的地址，这两个函数就变成：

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

## 接下来

- **只供查看：** 给编辑器加上 `readOnly`，或者[不用编辑器，只画成图片](code.md#不用编辑器生成图片)。
- **`.drawio` 文件：** `readDiagram` 也能打开。详见[打开与保存](editor.md#打开与保存)。
- **审批等由应用运行的流程：** [应用中的工作流](workflow.md)。
- **由用户自己制作的表单，或在自己的页面中只放入图：** [应用中的表单与审批](forms.md)。
- **Preact：** 从 `meguri/preact` 导入，props 相同。
- **改变高度：** 在用 `className` 指定之前，编辑器高 640 像素。
- **在服务器上生成首个 HTML 的应用：** 在浏览器中读取图，说明见[在服务器上](editor.md#在服务器上)。
- **完整的小应用：** [`examples/react`](https://github.com/aozame-io/meguri/tree/main/examples/react)
