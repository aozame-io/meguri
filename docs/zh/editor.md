# 嵌入编辑器

介绍应用可以传给编辑器什么、能得到什么。想先运行起来，请看[快速开始](start.md)；所有属性见[编辑器的属性](props.md)；不显示编辑器而读写图，请看[用代码处理图](code.md)。

> `meguri` 还没有发布到 npm。第一个版本发布之前，它在本仓库的 `packages/meguri` 中。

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

## 打开与保存

`readDiagram` 读取文件，`writeDiagram` 生成文件内容。在两者之间，图是一个不会改变的值：每次编辑都产生新的值，并传给 `onChange`。每个可以撤销的步骤调用一次，拖动过程中不会调用。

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

传入 `onSave` 后，在图上按 Ctrl+S（⌘S）或选择“文件”菜单中的“保存”就会调用它。同一个菜单还可以打开设备上的文件；传入 `onOpen` 后，改由应用用自己的方式打开。用 `fileItems` 可以加入应用自己的项目，例如“新建”。把图的名称和应用的按钮传给 `barStart` 和 `barEnd`，它们就会排在编辑器的工具栏里，上方只需要一栏。

`readDiagram` 接受文件的文本或文件本身（`Blob`）：专用格式的文件、`.drawio` 文件（页面可以是压缩的）、单独的一页（`<mxGraphModel>`），带有绘图数据的 SVG、PNG 和 HTML，[Visio 文件](files.md#visio-文件)、[PowerPoint 文件](files.md#powerpoint-文件)，以及 [Mermaid 和 PlantUML 文件](text.md#mermaid-文件)。传入其他内容时会抛出 `DiagramError`。如果文件由更新版本的编辑器创建，错误的 `isNewer` 为 true：这样的文件完全不会读入，因此不会因为在这里保存而丢失内容。

在自己的 `onSave` 中，可以用 `saveFile(file, name)` 把文件交给用户。在 iPhone 和 iPad 上，主屏幕应用无法下载文件，因此它会打开带有“存储到‘文件’”的共享菜单。请在点按之后立即调用。用户关闭菜单时返回 `false`。

```tsx file=src/SavedPlan.tsx
import { DiagramEditor, saveFile, writeDiagram } from 'meguri/react';

export const SavedPlan = () => (
  <DiagramEditor
    label="Plan"
    onSave={(diagram) => void saveFile(new Blob([writeDiagram(diagram, 'json')]), 'plan.megu')}
  />
);
```

## 只供查看

加上 `readOnly` 后，只能缩放、查看全图、查找、沿连线浏览、切换页面、停止线的流动、查看[尺寸和 CSS](design.md#尺寸和-css)，以及下载。

```tsx file=src/Shown.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Shown({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Sign-in flow" diagram={diagram} readOnly />;
}
```

如果只是显示图、不需要移动查看，使用 [`DiagramView`](workflow.md#显示进行到哪一步) 会轻得多。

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

像本例这样同时传入 `readOnly`，就只能写评论，不能修改图。无论哪种格式，评论都保存在图的文件里，也包含在 `onChange` 收到的图中。图片和打印件中没有评论。撤销不会影响评论。

编辑器直接使用传入的名字，而拿到文件的人都可以改动内容。如果必须确认是谁写的，请在服务器上检查要保存的内容。两个人同时写评论时会得到两份文件，编辑器不会把它们合并。

## 大小、文字与主题

编辑器高 640 像素，可以用 `className` 改变。宽度小于 720 像素时，图形列表和格式面板会盖在图上，并且一开始是关闭的。小于 1040 像素时，缩放、“全图”、搜索等会收进“更多工具”，工具栏保持一行。

颜色也跟随 `UiProvider`，例如 `tokens={{ accent: '#5b5bd6' }}`。编辑器内的文字和按钮比周围的 Najimu 组件小，好让图有更多空间；`fontSize` 和 `controlHeight` 不会改变它们。

界面文字跟随 `UiProvider`：英文、日文或中文。`locale` 设置单个编辑器的语言，`words` 替换个别文字：`words={{ save: 'Publish' }}`。

默认情况下，应用会包含全部三种语言的文字。在打包工具的条件（conditions）中加上 `meguri-one-language` 后，页面只加载浏览器语言中第一种有文字的语言，都没有时用英文。压缩后约减少 40 KB：

```ts nocheck
// vite.config.ts
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  resolve: { conditions: ['meguri-one-language', ...defaultClientConditions] },
});
```

`Bun.build` 中写 `conditions: ['meguri-one-language']`。它适合只在浏览器中运行、并跟随浏览器语言的应用：加上之后，`locale` 和 `UiProvider` 不再改变编辑器的文字。脚本的最外层会用到 `await`，需要 2021 年之后的浏览器。

深色主题下纸张也会变暗，图中的每种颜色都会换成与纸张对比度和原来相近的颜色：白色填充变暗，黑色线条变亮，蓝色仍是蓝色。文件中的颜色不变，格式面板的颜色栏也显示文件中的颜色。如果[颜色样式](design.md#样式)或 `.drawio` 文件自带深色主题的颜色，就使用该颜色。背景本来就是深色的页面在两种主题下看起来相同，图片的颜色也不会改变。

没有选中任何内容时，格式面板中有“深色主题下也使用白纸”，选中后图与浅色主题下相同。在应用中传入 `paper="white"` 也有同样的效果。下载和打印始终使用白纸的颜色；要在深色页面中放图片，请使用 `drawSvg(diagram, { theme: 'dark' })`，`drawPng` 也有同样的 `theme`。把 SVG 直接放入页面的 HTML 时，用 `theme: 'auto'` 可以跟随该页面的主题。作为单独的文件时，用 `theme: 'reader'` 可以跟随打开者的屏幕。

## 保存用户的图形

如果应用不保存这些图形，关闭页面后它们就会消失。保存的方法如下：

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

应用通过 `iconSets` 提供这样的图标集，内容可以是图标、分组框，以及由两者组成的架构。AWS 的图标集在 [`packages/aws-icons`](https://github.com/aozame-io/meguri/tree/main/packages/aws-icons)，尚未发布到 npm。自己的图标集可以这样写。在 `inFiles` 中写上 `.drawio` 文件里的名称后，打开这些文件时也会使用：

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

## 传入 MathJax

要使用[公式](looks.md#公式)，请在应用中安装 MathJax，并传入 `mathjax`：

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

这样，未选中任何内容时，格式面板中会出现“公式”，用于切换该页是否绘制公式。MathJax 压缩传输后约为 600 KB，在首次打开启用了公式的
页面时加载。未传入 `formulas` 或无法加载 MathJax 时，公式按原文显示。

## 在图中显示真实页面

图形的数据 `screen` 是故事的名称。传入 `screens` 后，图形中会显示真正的故事：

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

名称来自文件，请在应用自己的列表中查找，不要直接当作地址使用。

传入 `screenList`（`[{ name, title, group }]`）后，可以在格式面板中选择图形显示的页面，`name` 是传给 `screens` 的名称。

把文件中某个 `scenarios` 的 ID 传给 `scenario`，该场景不经过的部分会在图中变淡。

## 提供组件集和目录

应用可以通过 `kits` 提供组件集。使用其中第一个组件时，该组件集就会加入图表。之后应用提供其他版本时，会出现“更新”按钮，由使用者决定何时更新图表。

```tsx file=WithKits.tsx
import { DiagramEditor, readDiagram } from 'meguri/preact';

const parts = await readDiagram(await (await fetch('/parts.megu')).blob());

export default function WithKits() {
  return (
    <DiagramEditor label="Sign up" kits={[{ id: 'team', name: 'Team parts', diagram: parts }]} />
  );
}
```

编辑器通过 `id` 识别新版本，因此所有版本请使用相同的 `id`。图表只需读取一次，不要在每次绘制页面时都读取。

应用用 `openCatalog` 打开目录，再通过 `catalogs` 传入。传入 `defaultCatalogUrls` 或 `catalogUrls` 后，使用者还可以打开其他目录：

```tsx file=WithCatalog.tsx
import { DiagramEditor, openCatalog } from 'meguri/preact';

const parts = await openCatalog('https://aozame-io.github.io/soroe/demo/showcase/');

export default function WithCatalog() {
  return <DiagramEditor label="Checkout" catalogs={[parts]} defaultCatalogUrls={[]} />;
}
```

没有可读取的目录时，`openCatalog` 会抛出 `CatalogError`，原因在 `problem` 中。

传入 `onCatalogFiles` 后会出现文件夹和 ZIP 的按钮。用 `copyOf` 在收到的文件中查找目录，再用 `openCopy` 打开。`copyOf` 返回的是普通数据，可以存入 IndexedDB。打开的目录通过 `catalogs` 传入；点按“×”时会调用 `onCatalogRemove`。

## 在 Soroe 目录中使用

安装插件 `@meguri-dev/soroe-addon` 后，Soroe 目录中的每个 `*.flow.json` 文件都会成为一个页面。页面中会打开这个编辑器，图形里显示真正的 story。

```ts nocheck
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

在 `soroe dev` 中点按“保存”，图的更改和评论会写入文件。构建后的目录没有可以保存的服务器，因此只能查看。文件从 `src/` 中查找，在其他位置时用 `flowGlob` 指定。

图的上方可以选择文件中的场景。图的下方列出所有页面和跳转，并带有打开 story 的链接。如果一个页面有多个 story，在构建后的目录中可以在这里选择显示哪一个。

目录中的组件列在图形旁边的“资源”中。点按即可放到页面上，并在面板中更改 props。更改只影响图中的这一处，story 保持原样。在这里，任何语言的文字都会显示。停在 play 函数中途的页面不能更改 props。

如果组件的 story 带有 play 函数，它的文档页面末尾也会出现一张图。插件会播放这些 story，页面外观每变化一次就成为一个页面，线上写着输入的文字和按下的按钮。它和其他页面流程图一样，可以编辑、试用和评论。点按“保存”后，会写入 story 旁边的文件，例如 `Form.stories.tsx` 对应 `Form.plays.json`。每次打开页面时都会重新生成这张图，但移动过的位置、改过的名称、评论和添加的内容会保留，删除的内容不会再出现。构建后的目录包含项目所有文件夹中已保存的图。如果图在项目之外，请用 `playsGlob` 指定位置。

页面的宽度是 390，高度按 story 的需要决定。要改变大小或不显示图，请写在组件的 `parameters` 中。写在 `preview.ts` 中则对所有组件生效。

```ts nocheck
parameters: { flow: { screen: { width: 1280, height: 800 } } } // or { flow: { disable: true } }
```

## 文件路径、文档与以前的状态

- `file`：图文件的路径，会写入[向 AI 指出位置](ai.md#向-ai-指出位置)时复制的文字中。
- `documentFolder`：保存[用图生成的文档](documents.md#用图生成文档)并在下次找到它的文件夹。
- `earlier`：图以前的状态。[更改之处](review.md#更改之处)的面板会直接打开并列出差异，不再显示选择文件的按钮。[应用](app.md#历史记录)的历史记录就是这样显示的。

## 大型图

图形和线合计达到 300 个时，页面上只放置可见部分及其周围的内容，其余的在视图靠近时才放上去。全图、查找和保存的文件始终包含全部内容。在自己的测试中查找某个图形的元素之前，请先把它移到可见范围内。

形状和线条由显卡绘制。它使用 WebGL 2 和一个约 220 KB 的程序，程序在需要时才加载。同时看到数千个对象时效果最明显。图的外观不变，但文字的位置最多可能相差半个像素。程序加载之前以及无法运行时，由浏览器以 SVG 绘制；打印和下载也始终使用 SVG。没有真正的显卡时，除非同时看到数千个对象，否则也由浏览器绘制。

形状的元素会以不可见的方式留在页面上，供指针使用。形状和线条达到 300 个的图中，只有指针周围的元素存在。在自己的测试中查找元素之前，请先把指针移到该形状上。

## 使用 Content-Security-Policy 的页面

使用 Content-Security-Policy 的页面需要允许以下内容：

```text
script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:
```

如果图中要显示其他网站的图片，请把地址加到 `img-src`；如果形状中要显示其他页面，请加到 `frame-src`。

允许得更少时，编辑器仍可使用，文件内容不受影响，只是缺少以下功能：

| 未允许的内容                     | 缺少的功能                                                                                            |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `'wasm-unsafe-eval'`             | 由浏览器以 SVG 绘制，同时看到数千个对象时会变慢；线只会避开自己两端的图形；排列按钮中没有“按连线聚集” |
| `style-src` 的 `'unsafe-inline'` | 打印时不符合纸张大小                                                                                  |
| `img-src` 的 `data:` 和 `blob:`  | 预览、PNG 下载，以及文件中包含的图片                                                                  |
| `font-src` 的 `data:`            | 编辑器按钮等处的文字使用系统字体                                                                      |

无法运行 WebAssembly 的浏览器与第一行相同。两个 WebAssembly 程序都包含在脚本中，不需要另外放置文件。

## 在服务器上

用打包工具构建应用时，样式会随编辑器一起加入。不构建的页面请在 `@najimu/ui/styles.css` 之后引入 `meguri/styles.css`。

## 尚未提供

多人协作。
