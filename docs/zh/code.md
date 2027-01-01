# 用代码处理图

不显示编辑器，用代码读取、生成和绘制图的方法。除注明需要浏览器的之外，都可以在服务器上以及 Bun 和 Node.js 的脚本中运行。

这些函数可以从两个包导入。

| 包                             | 适合的情况                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------ |
| `meguri/react`（或 `/preact`） | 应用也使用编辑器。本页的大部分函数都在其中                                                       |
| `@meguri-dev/core`             | 既不需要编辑器，也不需要 React。本页的全部函数都在其中。用 `bun add @meguri-dev/core@alpha` 安装 |

`buildSite`、`siteFiles`、`siteInOne`、`drawExports`、`drawPptx` 以及[编辑器的一部分](#单独使用编辑器的一部分)只在 `@meguri-dev/core` 中。

## 读写图的文件

- **读取**：`await readDiagram(file)`，传入文本或 `Blob`。无法读取时的 `DiagramError` 见[可以读取的文件，以及无法读取时](editor.md#可以读取的文件以及无法读取时)。
- **写入**：`writeDiagram(diagram)` 返回与打开时格式相同的文本。也可以指定格式，例如 `writeDiagram(diagram, 'drawio')`。
- **查看格式**：`formatOf(diagram)` 返回下表中的名称。
- **给文件加上名称和类型**：`DIAGRAM_FILES` 中有每种格式的扩展名和文件类型。
- **让用户选择文件**：`OPENED_FILES` 列出 `readDiagram` 能打开的所有文件，可以直接传给 `showOpenFilePicker`。

| 格式       | 文件                                                     |
| ---------- | -------------------------------------------------------- |
| `'json'`   | 专用格式 `.megu`。读取其他种类的文件后，大多也是这种格式 |
| `'drawio'` | `.drawio`                                                |
| `'flow'`   | 页面流程图的 `.flow.json`                                |
| `'md'`     | 含有 Mermaid 图的 Markdown                               |
| `'csv'`    | 表格的 `.csv`                                            |

## 不用编辑器生成图片

| 要生成的内容          | 函数                                        | 没有浏览器时                                                         |
| --------------------- | ------------------------------------------- | -------------------------------------------------------------------- |
| SVG                   | `drawSvg(diagram)`                          | 可以                                                                 |
| PNG                   | `drawPng(diagram)`                          | [传入 `painter`](#在-bun-中生成-png) 后可以                          |
| JPEG、WebP            | `drawPicture(diagram, 'jpeg')`、`'webp'`    | 不可以                                                               |
| 会动的 GIF            | `drawGif(diagram)`                          | 不可以                                                               |
| 视频                  | `drawVideo(diagram, 'mp4')`、`'webm'`       | 不可以                                                               |
| 供查看的 HTML         | `drawHtml(diagram, { title, lang })`        | 可以                                                                 |
| React 组件的代码      | `drawReact(diagram, { page, name })`        | 可以                                                                 |
| 页面的 HTML、CSS、JS  | `buildSite(diagram, { page, title, lang })` | 可以                                                                 |
| 图形上设置的导出      | `drawExports(diagram)`                      | PNG 需要 `painter`                                                   |
| PowerPoint 的 `.pptx` | `drawPptx(diagram)`                         | 有[变成图片的内容](slides.md#导出为-powerpoint-文件)时需要 `painter` |

### SVG 与 PNG

`drawSvg` 返回 SVG 文件的文本，`drawPng` 返回 PNG 文件（`Blob`）。

```ts file=picture.ts
import { drawSvg, readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('plan.megu'));
await Bun.write('plan.svg', drawSvg(drawing, { page: 0, margin: 20 }));
```

两者都可以传入以下选项。`scale` 只用于 `drawPng`。

| 选项      | 作用                                                                                                             |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| `page`    | 第几页，从 0 开始。省略时为第一页                                                                                |
| `only`    | 要绘制的内容的 id，其内部内容也会绘制                                                                            |
| `area`    | 显示页面的哪一部分（`{ x, y, width, height }`），适合生成几张画面范围相同的图片                                  |
| `margin`  | 周围的留白。省略时为 10，幻灯片为 0                                                                              |
| `grid`    | 设为 `true` 时，同时绘制页面的网格                                                                               |
| `embed`   | 设为 `true` 时，图片中也带上图的数据，可作为 `.drawio.svg` 或 `.drawio.png` 以后再编辑。传入 `only` 时也带上全部 |
| `theme`   | 设为 `'dark'` 时，使用适合深色页面的颜色                                                                         |
| `time`    | 绘制[动画](looks.md#图形的动画)开始后过了这么多毫秒时的样子                                                      |
| `scale`   | 图中的一个像素用几个像素绘制。省略时为 2                                                                         |
| `measure` | 测量文字宽度的函数。没有浏览器时宽度是估算的，需要精确时请传入                                                   |

`drawSvg` 的 `theme` 还可以跟随显示的地方。

- **`'auto'`**：把 SVG 直接放入页面的 HTML 时使用，跟随该页面的主题。
- **`'reader'`**：作为单独的文件时使用，跟随打开者的屏幕。

### 在 Bun 中生成 PNG

没有浏览器时，由 [resvg](https://github.com/thx/resvg-js) 绘制 PNG。用 `bun add @resvg/resvg-js` 安装，再作为 `painter` 传入。在 Node.js 中也能运行。

```ts file=pictureInBun.ts
import { drawPng, readDiagram } from 'meguri/react';
import { resvg } from 'meguri/resvg';

const drawing = await readDiagram(Bun.file('plan.megu'));
const painter = await resvg();
await Bun.write('plan.png', await drawPng(drawing, { painter }));
```

- **字体**：使用这台计算机上的字体。服务器上常常没有中文字体，请先安装，或用 `resvg({ fontFiles: ['NotoSansSC.ttf'] })` 指定文件。
- **不会画出来的内容**：彩色表情符号。
- **换行的位置**：文字宽度是估算的，所以可能与编辑器不同。

### 其他图片与视频

- **JPEG 和 WebP**：用 `quality` 传入 0 到 1 的质量。
- **GIF 和视频**：线会流动，图形会动。
- **可用的视频格式**：因浏览器而异，由 `await videoKinds()` 给出。

### HTML 与 React 的代码

- **`drawHtml`**：把所有页面生成为一个 HTML 文件的文本。图的数据也在其中，不需要时传入 `embed: false`。
- **`drawReact`**：把一页生成为 React 组件的代码。

### 把页面做成 HTML、CSS 和 JS

`buildSite` 把一页上的界面生成为 `html`、`css`、`js`、`pictures` 和 `fonts`。如果没有可以成为界面的内容，例如空白页或只有数据库表的页面，则返回 `undefined`。

```ts file=site.ts
import { buildSite, siteFiles } from '@meguri-dev/core';
import { readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('screens.megu'));
const site = await buildSite(drawing, { page: 0, title: 'Sign in', lang: 'en' });
if (site !== undefined)
  await Promise.all(siteFiles(site).map(({ name, file }) => Bun.write(`site/${name}`, file)));
```

- **分成多个文件**：`siteFiles(site)` 返回带有 `name` 和 `file` 的列表。
- **合成一个 HTML**：`siteInOne(site)` 返回文本。

### 图形的导出与 PowerPoint

- **`drawExports`**：按图形上的导出设置生成图片，返回每个文件的 `name` 和 `file`（`Blob`）。传入 `only` 时，只生成这些 id 的图形的图片。
- **`archiveOf(files)`**：把 `drawExports` 或 `siteFiles` 返回的内容打包成一个 ZIP。
- **`drawPptx`**：把所有页面变成 `.pptx` 文件（`Blob`）。`names` 接收版式的名称和空占位符中的提示文字。
- **`drawXlsx`**：把文字表格变成 `.xlsx` 文件（`Blob`）。滚动时列名保持可见。文字不会被当作公式。

### 图片中的公式

把 `mathjax` 返回的内容作为 `formulas` 传入。需要先[安装 MathJax](editor.md#传入-mathjax)。只有启用了“公式”的页面才会绘制公式。

```ts file=formulas.ts
import { mathjax } from 'meguri/math';
import { drawSvg, type Diagram } from 'meguri/react';

export const withFormulas = async (diagram: Diagram): Promise<string> =>
  drawSvg(diagram, { formulas: await mathjax() });
```

## 用代码从文本生成图

`diagramFromText` 用 [Mermaid、SQL 等文本](text.md#可以使用的文本)生成一张新图。无法读取时抛出 `DiagramError`，行号在 `line` 中。

```ts file=fromText.ts
import { diagramFromText, writeDiagram } from 'meguri/react';

const diagram = diagramFromText('flowchart LR\n  A[Order] --> B{Paid?}');
await Bun.write('order.megu', writeDiagram(diagram));
```

### 让图与文本保持一致

只含一段文本的图可以写回该文本；文本在别处更改后，图也可以随之更新。

```ts file=told.ts
import { readDiagram, withTold, writeTold, type Diagram } from 'meguri/react';

export const open = (sql: string): Promise<Diagram> => readDiagram(sql, { name: 'shop.sql' });
/** The text again, after the drawing was changed. */
export const textOf = (diagram: Diagram): string => writeTold(diagram);
/** The drawing again, after the text was changed somewhere else. */
export const follow = (diagram: Diagram, sql: string): Diagram => withTold(diagram, sql);
```

- **`writeTold`**：返回原来的文本，只有在图中更改的部分不同。
- **`withTold`**：让图与文本一致。仍然存在的内容保持位置和外观。
- **抛出 `DiagramError` 的情况**：图中可写入的文本不是恰好一段。PlantUML 只能读取。

### 把图写成 Mermaid

`writeMermaid(diagram, { page: 0 })` 返回一页的文本。如果页面上没有任何可用 Mermaid 表示的内容，会抛出 `DiagramError`。

### Markdown 与 Excel 文件

- **按 Markdown 读取**：像 `readDiagram(text, { name: 'plan.md' })` 这样传入名称。没有名称时，根据文本中是否有 Mermaid 图来判断。
- **写入 Markdown**：`writeDiagram(diagram)` 返回整个文件的文本。
- **Markdown 中无法读取的图**：在 `diagram.markdown.unread` 中。
- **Excel 文件中没有读取的内容**：在 `diagram.unread` 中。

## 用代码处理数据库表

### 写出 SQL

`writeSql` 把页面上的表写成 `CREATE TABLE` 语句。`dialect` 可以是 `'postgres'`、`'mysql'` 或 `'sqlite'`，省略时为 `'postgres'`。页面上没有表时，会抛出 `DiagramError`。

```ts file=sql.ts
import { diagramFromText, writeSql } from 'meguri/react';

const diagram = diagramFromText('CREATE TABLE users (id bigint PRIMARY KEY, mail text NOT NULL)');
await Bun.write('users.sql', writeSql(diagram, { page: 0, dialect: 'mysql' }));
```

### 只写出更改部分的 SQL

`writeSqlChanges` 只写出同一张图在两个时间点之间的差别，作为 PostgreSQL 的迁移。

```ts file=sql-changes.ts
import { writeSqlChanges, type Diagram } from 'meguri/react';

export const migrationOf = (before: Diagram, after: Diagram) => ({
  up: writeSqlChanges(before, after),
  down: writeSqlChanges(after, before),
});
```

- **改了名称的内容**：表和列按 id 识别，因此会被重命名，数据行保留。
- **中途失败时**：全部内容在一个事务中，数据库保持原样。
- **移动数据的语句**：需要自己添加的位置有一行注释。到那里时新列已经存在，旧列也还在，名称不变，或在后面加上 `__gone`。
- **键的名称**：必须是 PostgreSQL 自动给出的名称。用 `writeSql` 创建的表就是这样。

### 以数据形式读取表

`databaseOf` 以数据形式返回页面上的表，例如供根据表生成表单的应用使用。

```ts file=tables.ts
import { databaseOf, type Diagram } from 'meguri/react';

export const listOf = (diagram: Diagram): string[] =>
  databaseOf(diagram).tables.map(
    ({ name, columns }) => `${name}: ${columns.map((column) => column.name).join(', ')}`,
  );
```

- **表**：有 `name`、`note` 和 `columns`。
- **表之间的关系**：哪些列引用哪些列，在 `references` 中。
- **id**：重命名后，表和列的 id 保持不变。

### 不打开编辑器更改表

`changeTables` 返回更改过表的新图，例如从应用自己的列表中修改时使用。表和列用 `databaseOf` 给出的 id 指定。新表会放在空白处。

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

## 单独使用编辑器的一部分

以下内容在 `@meguri-dev/core` 中，不需要编辑器，也不需要框架。使用示例见[包的说明（英文）](https://github.com/aozame-io/meguri/tree/main/packages/core)。

- **`createStage`**：把图显示在页面上，可以移动和缩放
- **`createExplorer`**：[沿连线浏览](lines.md#沿连线浏览)
- **`createPresenter`**：[演示页面](slides.md#演示页面)
- **`createPlayer`**：[试用页面](screens.md)。组件在其他页面上时，请同时传入 `diagram`
- **`pointTo`**：生成[向 AI 指出位置](ai.md#向-ai-指出位置)的文字
- **`openComments`**：把尚未解决的评论列成文字

## 文件中的名称

以下是 `.drawio` 文件的样式中使用的名称，大多与 draw.io 相同。

| 内容           | 名称                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------- |
| 线的种类       | `edgeStyle=entityRelationEdgeStyle`、`shape=pipe`、`sourcePerimeterSpacing`                         |
| 捆扎线条       | `ties`、`tieSpacing`                                                                                |
| 线条交叉       | `jumpStyle`、`jumpSize`                                                                             |
| 图形的形状     | `size`、`perimeterSpacing`、`glass`、`double`                                                       |
| 圆角半径       | `absoluteArcSize` 和 `arcSize`                                                                      |
| 阴影           | `shadowColor`、`shadowOpacity`、`shadowOffsetX`、`shadowOffsetY`、`shadowBlur`                      |
| 来自网址的字体 | `fontSource`                                                                                        |
| 叠加的填充     | `meguriPaints`。这是 meguri 独有的，draw.io 只显示下面的填充。在图的数据中，它是 `look` 的 `paints` |
