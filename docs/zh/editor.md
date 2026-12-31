# 嵌入编辑器

介绍应用可以传给编辑器什么、能得到什么。

- 想先运行起来：[快速开始](start.md)
- 查看所有属性：[编辑器的属性](props.md)
- 不显示编辑器而读写图：[用代码处理图](code.md)

> `meguri` 还没有发布到 npm。第一个版本发布之前，它在本仓库的 `packages/meguri` 中。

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

## 打开与保存

- **打开**：把文件传给 `readDiagram`，得到图。
- **保存**：把图传给 `writeDiagram`，得到文件内容。
- **接收编辑**：图是一个不会改变的值。每次编辑都产生新的值，并传给 `onChange`。每个可以撤销的步骤调用一次，拖动过程中不会调用。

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

### “文件”菜单与工具栏

| 属性                 | 作用                                                               |
| -------------------- | ------------------------------------------------------------------ |
| `onSave`             | 在图上按 Ctrl+S（⌘S）或选择“文件”菜单中的“保存”时调用              |
| `onOpen`             | 选择“打开”时，改由应用用自己的方式打开文件，而不是打开设备上的文件 |
| `fileItems`          | 在菜单中加入应用自己的项目，例如“新建”                             |
| `name`               | 下载文件的名称，不写 `.drawio` 等扩展名                            |
| `barStart`、`barEnd` | 把图的名称或应用的按钮排在编辑器工具栏的两端，上方只需要一栏       |

### 可以读取的文件，以及无法读取时

`readDiagram` 接受文件的文本或文件本身（`Blob`）。可以读取的文件与[“文件”菜单能打开的文件](files.md#可以打开的文件)相同。SVG、PNG 和 HTML 必须带有绘图数据。

无法读取时会抛出 `DiagramError`。

- **由更新版本创建的文件**：`isNewer` 为 true。这样的文件完全不会读入，因此不会因为在这里保存而丢失内容。
- **`.vsd`、`.ppt` 等旧格式，或带密码的文件**：`isTooOld` 为 true。
- **文本有书写错误**：`line` 中是行号。

### 把文件交给用户

在自己的 `onSave` 中交付文件时，使用 `saveFile(file, name)`。

```tsx file=src/SavedPlan.tsx
import { DiagramEditor, saveFile, writeDiagram } from 'meguri/react';

export const SavedPlan = () => (
  <DiagramEditor
    label="Plan"
    onSave={(diagram) => void saveFile(new Blob([writeDiagram(diagram, 'json')]), 'plan.megu')}
  />
);
```

- 在 iPhone 和 iPad 上会打开带有“存储到‘文件’”的共享菜单，因为主屏幕应用无法下载文件。
- 请在点按之后立即调用。
- 用户关闭菜单时返回 `false`。

## 只供查看

加上 `readOnly` 后，图不能修改。

```tsx file=src/Shown.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Shown({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Sign-in flow" diagram={diagram} readOnly />;
}
```

- **仍可使用**：缩放、查看全图、查找、沿连线浏览、切换页面、停止线的流动、[尺寸和 CSS](design.md#尺寸和-css)，以及下载。
- **只显示图、不需要移动查看时**：使用 [`DiagramView`](workflow.md#显示进行到哪一步) 会轻得多。

## 使用评论

把使用者的名字传给 `author` 后，就可以写[评论](review.md#评论)。不传时，只能阅读文件中已有的评论。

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

- **同时传入 `readOnly` 时**：像本例这样，只能写评论，不能修改图。
- **保存的位置**：图的文件里，无论哪种格式都会保留，也包含在 `onChange` 收到的图中。图片和打印件中没有评论。
- **撤销**：不会影响评论。

::: warning 不会核实名字
编辑器直接使用传入的名字，而拿到文件的人都可以改动内容。如果必须确认是谁写的，请在服务器上检查要保存的内容。
:::

两个人同时写评论时会得到两份文件，编辑器不会把它们合并。

## 大小、文字与主题

### 大小

编辑器高 640 像素，可以用 `className` 改变。它会随自身的宽度变化：

| 编辑器的宽度   | 变化                                             |
| -------------- | ------------------------------------------------ |
| 小于 1040 像素 | 缩放、搜索等也会收进“更多工具”，工具栏保持一行   |
| 小于 720 像素  | 图形列表和格式面板会盖在图上，并且一开始是关闭的 |

### 颜色与文字大小

颜色跟随 `UiProvider`，例如 `tokens={{ accent: '#5b5bd6' }}`。编辑器内的文字和按钮比周围的 Najimu 组件小，好让图有更多空间；`fontSize` 和 `controlHeight` 不会改变它们。

### 界面文字

- **不做设置时**：跟随 `UiProvider`，显示英文、日文或中文。
- **只改一个编辑器**：用 `locale` 设置语言。
- **替换个别文字**：写成 `words={{ save: 'Publish' }}`。

应用会包含全部三种语言的文字。在打包工具的条件（conditions）中加上 `meguri-one-language` 后，页面只加载浏览器语言中第一种有文字的语言，都没有时用英文。压缩后约减少 45 KB。

```ts nocheck
// vite.config.ts
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  resolve: { conditions: ['meguri-one-language', ...defaultClientConditions] },
});
```

`Bun.build` 中写 `conditions: ['meguri-one-language']`。

- 它适合只在浏览器中运行、并跟随浏览器语言的应用。加上之后，`locale` 和 `UiProvider` 不再改变编辑器的文字。
- 脚本的最外层会用到 `await`，需要 2021 年之后的浏览器。

### 深色主题

深色主题下纸张也会变暗，图中的每种颜色都会换成与纸张对比度和原来相近的颜色：白色填充变暗，黑色线条变亮，蓝色仍是蓝色。

- **文件中的颜色**：不变，格式面板的颜色栏也显示文件中的颜色。
- **自带深色主题的颜色时**：使用[颜色样式](design.md#样式)或 `.drawio` 文件中的该颜色。
- **不会改变的内容**：背景本来就是深色的页面，以及图片的颜色。
- **仍然使用白纸**：传入 `paper="white"`。用户可以在没有选中任何内容时选中“深色主题下也使用白纸”。
- **下载和打印**：始终使用白纸的颜色。要在深色页面中放图片，可以[用代码选择主题](code.md#svg-与-png)。

## 保存用户的图形

如果应用不保存用户登记的[自己的图形](shapes.md#自己的图形)，关闭页面后它们就会消失。保存的方法如下：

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

在应用或脚本中，可以用 `readLibrary` 和 `writeLibrary` 读写图形库文件。

## 提供图标集

可以把自家服务的徽标等放进图形列表。通过 `iconSets` 传入的图标集可以包含图标、分组框，以及由两者组成的架构。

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

- **读取的时机**：用户第一次在列表中打开该图标集或查找图形时，才会调用 `read`。
- **在 `.drawio` 文件中使用**：在 `inFiles` 中写上文件里名称的开头。打开含有这种名称的图时也会使用。
- **AWS 图标**：在 [`packages/aws-icons`](https://github.com/aozame-io/meguri/tree/main/packages/aws-icons)，尚未发布到 npm。

## 传入 MathJax

要使用[公式](looks.md#公式)，请在应用中安装 MathJax，并传入 `mathjax`。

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

- **绘制公式**：未选中任何内容时，格式面板中会出现“公式”，每个页面单独切换。
- **加载的时机**：首次打开启用了“公式”的页面时。压缩传输后约为 550 KB。
- **未传入 `formulas` 或无法加载时**：按原文显示。

## 在图中显示真实页面

在图形的数据 `screen` 中写上页面名称，再通过 `screens` 返回该名称对应的页面。图形中就会显示 Storybook 或 Soroe 的 story、应用的页面等。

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

::: warning 不要把名称直接当作地址
名称来自文件，而别处来的文件里可以写任何地址。请在应用自己的列表中查找。
:::

- **让用户选择页面**：传入 `screenList`（`[{ name, title, group }]`）后，格式面板中会出现选择栏。`name` 是传给 `screens` 的名称。
- **突出一个场景**：把文件中某个 `scenarios` 的 ID 传给 `scenario`，该场景不经过的部分会变淡。

## 提供组件集和目录

### 组件集

[组件集](design.md#组件集使用其他图表的组件)用来使用其他图中的组件。通过 `kits` 传入。

```tsx file=src/WithKits.tsx
import { DiagramEditor, readDiagram } from 'meguri/react';

const parts = await readDiagram(await (await fetch('/parts.megu')).blob());

export default function WithKits() {
  return (
    <DiagramEditor label="Sign up" kits={[{ id: 'team', name: 'Team parts', diagram: parts }]} />
  );
}
```

- **加入图的时机**：使用其中第一个组件时。
- **传入其他版本时**：组件集上会出现“更新”按钮，由用户决定何时更新图。
- **`id`**：所有版本请使用相同的 `id`，编辑器靠它识别新版本。
- **读取图的次数**：只读取一次，不要在每次绘制页面时都读取。

### 组件目录

[组件目录](design.md#组件目录使用设计系统的真实组件)用 `openCatalog` 打开，再通过 `catalogs` 传入。

```tsx file=src/WithCatalog.tsx
import { DiagramEditor, openCatalog } from 'meguri/react';

const parts = await openCatalog('https://aozame-io.github.io/soroe/demo/showcase/');

export default function WithCatalog() {
  return <DiagramEditor label="Checkout" catalogs={[parts]} defaultCatalogUrls={[]} />;
}
```

- **让用户打开其他目录**：传入 `defaultCatalogUrls` 或 `catalogUrls` 后，会出现地址栏。
- **没有可读取的目录时**：`openCatalog` 会抛出 `CatalogError`，原因在 `problem` 中。

如果还要能打开电脑上的目录，请传入 `onCatalogFiles`，会出现文件夹和 ZIP 的按钮。

1. 把收到的文件传给 `copyOf`，在其中查找目录。
2. 用 `openCopy` 打开找到的目录，再通过 `catalogs` 传入。
3. 如果下次还要使用，请把 `copyOf` 返回的内容存入 IndexedDB。它是普通数据，可以直接存入。

用户点按“×”时会调用 `onCatalogRemove`。

## 在 Soroe 目录中使用

安装插件 `@meguri-dev/soroe-addon` 后，[Soroe](https://aozame-io.github.io/soroe/) 目录中的每个 `*.flow.json` 文件都会成为一个页面。页面中会打开这个编辑器，图形里显示真正的 story。

```ts nocheck
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

- **保存**：在 `soroe dev` 中点按“保存”，图的更改和评论会写入文件。构建后的目录没有可以保存的服务器，因此只能查看。
- **查找文件的位置**：`src/` 中。在其他位置时用 `flowGlob` 指定。
- **选择场景**：在图上方的栏中选择。
- **打开 story**：图的下方列出所有页面和跳转，并带有链接。如果一个页面有多个 story，在构建后的目录中可以在这里选择显示哪一个。
- **放置组件**：组件列在图形旁边的“资源”中。点按即可放到页面上，并在面板中更改 props。更改只影响图中的这一处，story 保持原样。

### 由 play 函数生成的图

如果组件的 story 带有 play 函数，它的文档页面末尾也会出现一张图。插件会播放这些 story，页面外观每变化一次就成为一个页面，线上写着输入的文字和按下的按钮。

- **修改**：和其他页面流程图一样，可以编辑、试用和评论。
- **保存**：写入 story 旁边的文件，例如 `Form.stories.tsx` 对应 `Form.plays.json`。
- **重新生成时**：每次打开页面时图都会更新。移动过的位置、改过的名称、评论和添加的内容会保留，删除的内容不会再出现。
- **构建后的目录**：包含项目所有文件夹中已保存的图。如果图在项目之外，请用 `playsGlob` 指定位置。
- **不能更改 props 的内容**：停在 play 函数中途的页面。

页面的宽度是 390，高度按 story 的需要决定。要改变大小或不显示图，请写在组件的 `parameters` 中。写在 `preview.ts` 中则对所有组件生效。

```ts nocheck
parameters: { flow: { screen: { width: 1280, height: 800 } } } // or { flow: { disable: true } }
```

## 文件路径、文档与以前的状态

- **`file`**：图文件的路径，会写入[向 AI 指出位置](ai.md#向-ai-指出位置)时复制的文字中。
- **`follows`**：表示现在传入的 `diagram` 是 AI 等其他人改写文件后的结果。打开的页面、缩放比例和选中的内容保持不变，撤销也能取消这次更改。
- **`documentFolder`**：保存[用图生成的文档](documents.md#用图生成文档)并在下次找到它的文件夹。
- **`earlier`**：图以前的状态。[更改之处](review.md#更改之处)的面板会直接打开并列出差异。[应用](app.md#历史记录)的历史记录就是这样显示的。

## 大型图

图形和线合计达到 300 个时，页面上只放置可见部分及其周围的内容。全图、查找和保存的文件始终包含全部内容。

图形和线由显卡绘制。同时看到数千个对象时效果最明显。

- **需要的条件**：WebGL 2 和一个约 300 KB 的程序，程序在需要时才加载。
- **外观**：不变，只有文字的位置最多可能相差半个像素。
- **由浏览器以 SVG 绘制的情况**：程序加载之前，以及无法运行的环境。没有真正的显卡时，除非同时看到数千个对象，否则也使用 SVG。打印和下载始终由 SVG 生成。

::: tip 在自己的测试中查找图形的元素时
图形的元素会以不可见的方式留在页面上，供指针使用。达到 300 个的图中，只有指针周围的元素存在。请先把图形移到可见范围内，再把指针移到它上面。
:::

## 使用 Content-Security-Policy 的页面

使用 Content-Security-Policy 的页面需要允许以下内容：

```text
script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:
```

如果图中要显示其他网站的图片，请把地址加到 `img-src`；如果图形中要显示其他页面，请加到 `frame-src`。

允许得更少时，编辑器仍可使用，文件内容不受影响，只是缺少以下功能：

| 未允许的内容                     | 缺少的功能                                                                                            |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `'wasm-unsafe-eval'`             | 由浏览器以 SVG 绘制，同时看到数千个对象时会变慢；线只会避开自己两端的图形；排列按钮中没有“按连线聚集” |
| `style-src` 的 `'unsafe-inline'` | 打印时不符合纸张大小                                                                                  |
| `img-src` 的 `data:` 和 `blob:`  | 预览、PNG 下载，以及文件中包含的图片                                                                  |
| `font-src` 的 `data:`            | 编辑器按钮等处的文字使用系统字体                                                                      |

无法运行 WebAssembly 的浏览器与第一行相同。WebAssembly 程序都包含在脚本中，不需要另外放置文件。

## 在服务器上

在服务器上生成首个 HTML 的应用也可以使用。

| 组件                             | 服务器的 HTML 中包含的内容                                 |
| -------------------------------- | ---------------------------------------------------------- |
| `DiagramEditor`、`DiagramCanvas` | 只有按钮和面板等外框。图在浏览器开始运行后才出现           |
| `DiagramView`                    | 也包含图。文字宽度是估算的，在浏览器中会于显示之前重新测量 |

- **读取图的位置**：服务器上没有 `localStorage`。如果像[快速开始](start.md)那样从中读取，请像[打开与保存](#打开与保存)的例子那样在 `useEffect` 中读取。
- **样式**：用打包工具构建应用时，会随编辑器一起加入。不构建的页面请在 `@najimu/ui/styles.css` 之后引入 `meguri/styles.css`。
- **只需要图片时**：使用[用代码处理图](code.md)中的函数。

## 尚未提供

目前还不能由多人同时修改一张图。
