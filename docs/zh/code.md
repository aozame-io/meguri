# 用代码处理图

不显示编辑器，用代码读取、生成和绘制图的方法。除注明需要浏览器的之外，都可以在服务器上运行。

`formatOf` 返回图的格式（`'json'`、`'drawio'` 或 `'flow'`）。`writeDiagram` 的第二个参数可以指定格式：`writeDiagram(diagram, 'drawio')`。`DIAGRAM_FILES` 中有每种格式的扩展名和文件类型。`OPENED_FILES` 列出 `readDiagram` 能打开的所有文件类型，可以直接传给 `showOpenFilePicker`。“文件”菜单可以下载这两种格式。

## 不用编辑器生成图片

`drawSvg` 把一页变成 SVG 文件的文本。它也可以在服务器上运行。服务器上没有可供测量的字体，所以文字宽度是估算的；可以用 `measure` 传入自己的函数。

```ts file=picture.ts
import { drawSvg, readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('plan.megu'));
await Bun.write('plan.svg', drawSvg(drawing, { page: 0, margin: 20 }));
```

`drawPng` 把一页变成 PNG 文件（`Blob`），图中的一个像素用两个像素绘制，可以用 `scale` 改变。在浏览器中不需要其他东西。给 `drawSvg` 或 `drawPng` 传入 `embed: true`，图片中就会带上绘图数据，可用作 `.drawio.svg` 或 `.drawio.png`。`only` 接收要绘制的内容的 id，只画它们及其内部内容；与 `embed` 一起使用时，文件中仍会带上完整的绘图数据。

给 `drawSvg` 或 `drawPng` 传入 `time`，得到的是[动画](looks.md#图形的动画)开始后过了这么多毫秒时的样子。`area`（`{ x, y, width, height }`）决定显示页面的哪一部分，适合生成几张画面范围相同的图片。

`drawPicture(diagram, 'jpeg')` 和 `drawPicture(diagram, 'webp')` 生成其他格式的图片，`quality` 为 0 到 1 的质量。`drawGif(diagram)` 生成线会流动、图形会动的 GIF。`drawVideo(diagram, 'mp4')` 把同样的内容生成为视频（也可以用 `'webm'`），可用的格式由 `await videoKinds()` 给出。这些都需要浏览器。`drawHtml(diagram, { title, lang })` 把所有页面生成为一个 HTML 文件的文本，在任何环境都能运行。除非传入 `embed: false`，图的数据也在其中。`drawReact(diagram, { page, name })` 把一页生成为 React 组件的代码。传入 `grid: true` 时，都会同时绘制页面的网格。

`await buildSite(diagram, { page, title, lang })` 把页面上的界面生成为 `html`、`css`、`js` 和 `pictures`，没有界面的页面返回 `undefined`。`siteFiles(site)` 把它们变成文件列表，可以传给 `archiveOf` 或并排写入。`siteInOne(site)` 生成一个 HTML 文本。

`drawExports(diagram)` 按图形上的导出设置生成图片，返回每个文件的 `name` 和 `file`（`Blob`）。`archiveOf(files)` 把它们打包成 ZIP。传入 `only` 时，只生成这些 id 的图形的图片。这里的 PNG 同样需要浏览器或 `painter`。

`drawPptx(diagram)` 把所有页面变成 PowerPoint 的 `.pptx` 文件（`Blob`）。其中一部分会[变成图片](slides.md#导出为-powerpoint-文件)，含有这些内容的图需要浏览器或 `painter`。`names` 接收版式的名称和空占位符中的提示文字。

### 在 Bun 中生成 PNG

没有浏览器时，由 [resvg](https://github.com/thx/resvg-js) 绘制 PNG。用 `bun add @resvg/resvg-js` 安装，再作为 `painter` 传给 `drawPng` 或 `drawExports`。在 Node.js 中也能运行。

```ts file=pictureInBun.ts
import { drawPng, readDiagram } from 'meguri/react';
import { resvg } from 'meguri/resvg';

const drawing = await readDiagram(Bun.file('plan.megu'));
const painter = await resvg();
await Bun.write('plan.png', await drawPng(drawing, { painter }));
```

文字使用这台计算机上的字体。服务器上常常没有中文字体，请先安装，或用 `resvg({ fontFiles: ['NotoSansSC.ttf'] })` 指定文件。彩色表情符号不会画出来。文字宽度和 `drawSvg` 一样是估算的，所以换行的位置可能与编辑器不同。

## 用代码从文本生成图

在代码中，`diagramFromText` 会生成一张新图，在服务器上也能使用。无法读取时抛出 `DiagramError`，行号在 `line` 中：

```tsx nocheck
import { diagramFromText, drawSvg } from 'meguri/react';

const diagram = diagramFromText('flowchart LR\n  A[Order] --> B{Paid?}');
const svg = drawSvg(diagram);
```

在代码中，只含一段文本的图可以写回该文本；文本在别处更改后，图也可以随之更新：

```ts nocheck
import { readDiagram, withTold, writeTold } from 'meguri';

const diagram = await readDiagram(sql, { name: 'shop.sql' });
writeTold(diagram);
withTold(diagram, newSql);
```

`writeTold` 返回原来的文本，只有在图中更改的部分不同。使用 `withTold` 时，仍然存在的内容保持位置和外观。
如果图中可写入的文本不是恰好一段，两者都会抛出 `DiagramError`。PlantUML 只能读取。

在代码中，`writeMermaid(diagram, { page: 0 })` 返回一页的文本。如果页面上没有任何可用 Mermaid 表示的内容，会抛出 `DiagramError`。

`readDiagram(text, { name: 'plan.md' })` 根据名称按 Markdown 读取。没有名称时，根据文本中是否有 Mermaid 图来判断。`writeDiagram(diagram)` 返回整个文件的文本。

`.ppt`、`.vsd` 或带密码的文件等无法读取的旧格式，会抛出 `isTooOld` 为 true 的 `DiagramError`。Excel 文件中没有读取的内容列在图的 `unread` 中。Markdown 文件中无法读取的图可以通过 `markdown.unread` 查看。

## 用代码处理数据库表

在代码中可以使用 `writeSql`。它也能在服务器上运行；页面上没有这样的表时，会抛出 `DiagramError`。

```ts file=sql.ts
import { diagramFromText, writeSql } from 'meguri/react';

const diagram = diagramFromText('CREATE TABLE users (id bigint PRIMARY KEY, mail text NOT NULL)');
await Bun.write('users.sql', writeSql(diagram, { page: 0, dialect: 'mysql' }));
```

`writeSqlChanges` 只写出同一张图在两个时间点之间的差别，作为 PostgreSQL 的迁移。表和列按 id 识别，因此改了名称的会被重命名，数据行保留。全部内容在一个事务中。需要自己添加语句来移动数据的位置有一行注释：到那里时新列已经存在，旧列也还在（名称不变，或在后面加上 `__gone`）。键的名称必须是 PostgreSQL 自动给出的名称，就像用 `writeSql` 创建时那样。

```ts file=sql-changes.ts
import { writeSqlChanges, type Diagram } from 'meguri/react';

export const migrationOf = (before: Diagram, after: Diagram) => ({
  up: writeSqlChanges(before, after),
  down: writeSqlChanges(after, before),
});
```

`databaseOf` 以数据形式返回页面上的表，例如供根据表生成表单的应用使用。每个表有 `name`、`note` 和 `columns`，哪些列引用哪些列则在 `references` 中。重命名后，表和列的 id 保持不变。

```ts file=tables.ts
import { databaseOf, type Diagram } from 'meguri/react';

export const listOf = (diagram: Diagram): string[] =>
  databaseOf(diagram).tables.map(
    ({ name, columns }) => `${name}: ${columns.map((column) => column.name).join(', ')}`,
  );
```

### 不打开编辑器更改表

`changeTables` 无需打开编辑器即可更改表，例如从应用自己的列表中修改。它返回新的图，新表会放在空白处。表和列用 `databaseOf` 给出的 id 指定。

```ts file=change-tables.ts
import { changeTables, type Diagram } from 'meguri/react';

export const withTags = (diagram: Diagram): Diagram =>
  changeTables(diagram, (tables) => {
    const tags = tables.addTable();
    tables.changeTable(tags, { name: 'tags' });
    const word = tables.addColumn(tags);
    tables.changeColumn(word, { name: 'word', type: 'text' });
    tables.setKey(word, 'NN', true);
  });
```

## 图片中的公式

把 `mathjax` 的返回值传给 `drawSvg`：

```tsx nocheck
import { mathjax } from 'meguri/math';
import { drawSvg } from 'meguri/react';

const svg = drawSvg(diagram, { formulas: await mathjax() });
```

## 单独使用编辑器的一部分

以下内容在 `@meguri-dev/core` 中，不需要编辑器，也不需要框架：

- `createExplorer`：[沿连线浏览](lines.md#沿连线浏览)
- `createPresenter`：[演示页面](slides.md#演示页面)
- `createPlayer`：[试用页面](screens.md)。组件在其他页面上时，请同时传入 `diagram`
- `pointTo`：生成[向 AI 指出位置](ai.md#向-ai-指出位置)的文字，`openComments` 会列出尚未解决的评论

## 文件中的名称

以下是 `.drawio` 文件的样式中使用的名称，大多与 diagrams.net 相同。

| 内容           | 名称                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| 线的种类       | `edgeStyle=entityRelationEdgeStyle`、`shape=pipe`、`sourcePerimeterSpacing`                              |
| 捆扎线条       | `ties`、`tieSpacing`                                                                                     |
| 线条交叉       | `jumpStyle`、`jumpSize`                                                                                  |
| 图形的形状     | `size`、`perimeterSpacing`、`glass`、`double`                                                            |
| 圆角半径       | `absoluteArcSize` 和 `arcSize`                                                                           |
| 阴影           | `shadowColor`、`shadowOpacity`、`shadowOffsetX`、`shadowOffsetY`、`shadowBlur`                           |
| 来自网址的字体 | `fontSource`                                                                                             |
| 叠加的填充     | `meguriPaints`。这是 meguri 独有的，diagrams.net 只显示下面的填充。在图的数据中，它是 `look` 的 `paints` |
