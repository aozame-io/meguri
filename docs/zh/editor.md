# 绘图编辑器

`meguri` 是采用 Soroe UI 外观的绘图编辑器：用线连接图形，可以有一页或多页。它有自己的文件格式，也能打开和保存 `.drawio` 文件。它是独立的包，不画图的应用不会带上它。

> `meguri` 还没有发布到 npm。第一个版本发布之前，它在本仓库的 `packages/meguri` 中。

```sh
bun add meguri @soroe/ui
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

组件目录中有打开了一张小流程图的、空白的和只供查看的编辑器等示例，用 `mise run dev:catalog` 打开。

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

传入 `onSave` 后，在图上按 Ctrl+S（⌘S）或选择“文件”菜单中的“保存”就会调用它。同一个菜单还可以打开设备上的文件；传入 `onOpen` 后，改由应用用自己的方式打开。

`readDiagram` 接受文件的文本或文件本身（`Blob`）：专用格式的文件、`.drawio` 文件（页面可以是压缩的）、单独的一页（`<mxGraphModel>`），以及带有绘图数据的 SVG 和 PNG。传入其他内容时会抛出 `DiagramError`。如果文件由更新版本的编辑器创建，错误的 `isNewer` 为 true：这样的文件完全不会读入，因此不会因为在这里保存而丢失内容。

## 两种文件格式

图以打开时的格式保存。在这个编辑器中新建的图以专用格式 `.megu` 保存；从 `.drawio` 文件打开的图仍然保存为 `.drawio`，使用同一文件的其他人可以继续编辑。

|              | `.megu`                                         | `.drawio`                  |
| ------------ | ----------------------------------------------- | -------------------------- |
| 内容         | JSON，每个图形或每条线占一行                    | diagrams.net 的 XML        |
| 适合         | 与代码放在一起的图：评审时能看出哪个图形改变了  | 与 diagrams.net 的用户交换 |
| 能保存什么   | 这个编辑器的全部功能，包括 `.drawio` 无法表示的 | diagrams.net 的功能        |
| 还有谁能打开 | 目前只有这个编辑器                              | 许多软件                   |

`formatOf` 返回图的格式（`'json'`、`'drawio'` 或 `'flow'`）。`writeDiagram` 的第二个参数可以指定格式：`writeDiagram(diagram, 'drawio')`。`DIAGRAM_FILES` 中有每种格式的扩展名和文件类型。“文件”菜单可以下载这两种格式。

把图换成另一种格式再换回来，图形、线、图层、页面和样式都不变。`.drawio` 文件中编辑器不认识的内容会一起写入 `.megu` 文件，保存为 `.drawio` 时会恢复。只有不属于任何页面或图形的元素不会保留。

## 页面流程图

`*.flow.json` 文件列出应用的页面以及页面之间的跳转，格式与 [Story Flow](https://github.com/zigbang/storybook-addon-story-flow) 相同。`readDiagram` 把它打开为一张图：每个页面是一个图形，每个分支是一个菱形，每次跳转是一条线。保存后仍是 `*.flow.json`，其他工具照样能读出页面、分支和跳转。这种格式没有位置存放的内容，例如页面的位置、颜色和旁边的备注，会写在 `x-meguri` 下，其他工具会跳过它。打开后没有修改的文件，保存后与原来相同。

添加的矩形会成为页面，菱形会成为分支，连接两者的线会成为跳转。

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

点按工具栏中的“试用页面”，会从所选页面或第一个页面开始逐页显示，并沿着连线前进。要让页面中的按钮通向下一页，请在按钮上放一个矩形，再从矩形画出连线；没有文字的矩形在试用时不会显示。其他去向以按钮的形式排在页面下方。

如果文件中有 `scenarios`，可以在该窗口的列表中选择一个场景，之后只会出现这个场景的页面和跳转。在图中，图形和线的数据 `scenarios` 里写着场景的 ID，用逗号分隔。没有写的线，属于两端页面共同所在的场景。

## 在 Soroe 目录中使用

安装插件 `@meguri-dev/soroe-addon` 后，Soroe 目录中的每个 `*.flow.json` 文件都会成为一个页面。页面中会打开这个编辑器，图形里显示真正的 story。

```ts nocheck
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

在 `soroe dev` 中点按“保存”，图的更改和评论会写入文件。构建后的目录没有可以保存的服务器，因此只能查看。文件从 `src/` 中查找，在其他位置时用 `flowGlob` 指定。

## 模板

“文件”菜单的“从模板创建”中有 15 种可以作为起点的图：业务等流程、软件的结构与步骤，以及思维导图、任务看板、时间线等想法与计划的图。选中的模板会以编辑器的语言放在页面现有内容的下方，由普通的图形和线组成，可以直接编辑。

用 `templates` 可以添加应用自己的模板，它们排在最前面。`drawing` 是 `.drawio` 文件的文本，只使用其中的第一页。

```tsx file=src/OurTemplates.tsx
import { DiagramEditor, diagramFromText, writeDiagram } from 'meguri/react';

const answer = diagramFromText(`flowchart LR
  ask[Question] --> look[Look it up] --> tell[Answer]`);
const templates = [{ name: 'Answering a customer', drawing: writeDiagram(answer, 'drawio') }];

export default function OurTemplates() {
  return <DiagramEditor label="New diagram" templates={templates} />;
}
```

## 从文本生成图

“文件”菜单中的“从文本生成图”会把文本变成图形和线，放在页面已有内容的下方。之后它们与其他图形和线一样，可以移动、写字和连接。文本本身不会保留。可以使用的文本有：

- [Mermaid](https://mermaid.js.org) 的流程图、状态图、类图、ER 图或时序图
- SQL 的 `CREATE TABLE`，以及之后添加键的 `ALTER TABLE … ADD FOREIGN KEY`。每个表变成列出各列的方框，每个外键变成一条线
- 用逗号分隔的表格（CSV），或从电子表格复制的行。每一行变成一个图形，显示 `name` 列的值；没有 `name` 列时使用第一列

表格前以 `#` 开头的行可以指定更多内容，写法与 diagrams.net 相同。`%name%` 会替换为该行 `name` 列的值：

```csv
# label: %name%<br>%job%
# style: rounded=1;fillColor=%color%;
# connect: {"from": "boss", "to": "name", "invert": true, "style": "endArrow=block;"}
# layout: verticalflow
name,job,boss,color
Ann,CFO,,#dae8fc
Bo,IT,Ann,#d5e8d4
Cy,HR,Ann,#d5e8d4
```

| 词                                                           | 指定的内容                                                                                                            |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `label`、`style`                                             | 图形的文字和外观。外观的写法与 `.drawio` 文件相同                                                                     |
| `stylename`、`styles`、`unknownstyle`、`labelname`、`labels` | 按某一列的值决定的外观和文字                                                                                          |
| `connect`                                                    | 在 `to` 列中查找 `from` 列里写的名称，并与找到的行连线。`label`、`fromlabel`、`tolabel`、`style` 和 `invert` 可以省略 |
| `parent`、`parentstyle`、`identity`                          | 写明放入哪一行图形中的列，以及那个图形的外观                                                                          |
| `width`、`height`、`padding`                                 | 数字、`auto`，或 `@` 加列名                                                                                           |
| `layout`                                                     | `auto`、`verticalflow`、`horizontalflow`、`organic`、`circle`；为 `none` 时放在 `left` 和 `top` 指定的列所写的位置    |
| `levelspacing`                                               | 流程中两层之间的最小间距                                                                                              |
| `ignore`、`link`                                             | 不随图形保留的列，以及写有链接地址的列                                                                                |

`list`、`container`、`nodespacing` 和 `edgespacing` 不起作用。其他服务器上的图片不会加载。

写错的地方不会靠猜测补全：窗口会说明哪一行无法读取。编辑器不认识的形状名称会被忽略，Mermaid 图中的链接、图标、图片和主题也不会加入。

在代码中，`diagramFromText` 会生成一张新图，在服务器上也能使用。无法读取时抛出 `DiagramError`，行号在 `line` 中：

```tsx nocheck
import { diagramFromText, drawSvg } from 'meguri/react';

const diagram = diagramFromText('flowchart LR\n  A[Order] --> B{Paid?}');
const svg = drawSvg(diagram);
```

## 图片、打印与 PDF

“文件”菜单可以把当前页下载为 PNG 或 SVG。两者都有可以再编辑的版本（`.drawio.png` 和 `.drawio.svg`）：在 README 或 Wiki 中它们和普通图片一样显示，同时带有完整的绘图数据，这个编辑器和 diagrams.net 都能打开。把这样的图片交给别人，也就把图的所有页面交给了对方。

“打印或存为 PDF…”会打开浏览器的打印窗口。图的每一页各占一张纸，纸张与该页一样大，文字和线条放大后仍然清晰。在打印窗口中选择存为 PDF，就能得到文件。

这些文件的名称由 `name` 决定，不含扩展名。

## 文件中保留的内容

编辑器不认识的内容会原样留在文件里。不做编辑直接保存，得到的是同样的元素和属性；编辑只会改变所涉及的对象。

有些内容在这里的样子与原来的软件不同：

- 图形库中的图形（例如云服务的图标）画成带文字的矩形
- 文件内含的图片会显示。只有链接的图片不会去获取
- 含有多种样式的文字（例如其中一个词是粗体），在这里编辑后会变成一种样式
- 公式画成普通的文字，除非应用传入了 [MathJax](#公式)

## 使用鼠标

| 要做的事           | 操作                                                 |
| ------------------ | ---------------------------------------------------- |
| 添加图形           | 在列表中点按，或把它拖到要放的位置                   |
| 连接两个图形       | 选中一个，从它旁边的箭头拖到另一个                   |
| 添加已连接的图形   | 点按图形旁边的箭头                                   |
| 在图形或线上写文字 | 双击；按 Esc 或点按别处结束                          |
| 添加文本           | 双击空白处                                           |
| 选择多个           | 拖出一个框把它们围住，或按住 Shift 选择              |
| 移动副本           | 按住 Alt 拖动                                        |
| 只沿一个方向移动   | 按住 Shift 拖动                                      |
| 自由移动           | 按住 Ctrl 或 ⌘ 拖动，不对齐网格和参考线              |
| 保持图形的比例     | 按住 Shift 拖动角；再按住 Alt 则中心不动             |
| 移动视图           | 滚轮、中键，或按住空格键拖动                         |
| 缩放               | Ctrl 或 ⌘ 加滚轮，或双指捏合；指针下方的位置保持不动 |

连接在图形上的线会跟随图形移动，并绕开所连接的两个图形。在边的中点附近松开，线的端点就固定在那里。在没有图形的地方松开，线就在那里结束。

拖动图形时，它的边或中心与其他图形对齐的地方会停住，参考线会显示与哪个图形对齐。

在触摸屏上，点按可以选中，选中后可以拖动。单指在其他地方拖动会移动视图，双指可以缩放。

## 图形列表

图形列表分为七类：基本、容器、流程图、UML、BPMN、网络和箭头。上方的“查找图形”会在所有类别中查找，也可以用图形的用途（“判断”“数据库”）或英文名称来查找。

类由标题、字段行和方法行组成，它们是容器中的普通文字：双击即可修改，需要更多字段时复制一行。

画时序图时，把生命线并排放置，在虚线之间画出消息。消息的端点固定在松开时的高度，并随生命线移动。

## 用 BPMN 绘制流程

列表中的“BPMN”有事件、任务、网关、数据和会话。选中页面上的一个，格式面板中的“BPMN”就可以更改它的含义：

- **事件**：在流程中的位置（开始、中间、任务的边界、结束），以及消息、定时器等标记。发送内容的事件，标记是实心的；不中断任务的事件，边框是虚线。
- **任务**：由谁或由什么执行，边框（调用、事务、事件子流程），以及底部的“循环”“内含步骤”等标记。
- **网关**：排他、并行、包容、基于事件或复杂。
- **数据**：输入还是输出，是否有多个。

泳池和泳道在“容器”中。编辑器不检查流程是否符合 BPMN 的规则，也不能读写 `.bpmn` 文件。在 `.drawio` 文件中，这些图形就是 draw.io 自带的图形。

## 网络设备

列表中的“网络”有电脑、服务器、路由器、交换机、防火墙等设备。设备的文字显示在图案下方，线连接到围住图案的方框边缘。颜色和其他图形一样，在“外观”中更改。

这些图案是 meguri 自己绘制的。打开含有 draw.io 网络图形的文件时，会用最接近的图案显示，并保留原来的名称：再用 draw.io 打开时，显示的仍是 draw.io 的图案。

## 弯折线

选中一条线后，线上会出现可以拖动的圆点。对于直角线，拖动一段上的圆点会把这一段横向或纵向移开；对于直线，拖动中间的圆点会在那里形成一个拐角。把拐角拖回直线的位置，它就会消失。拖动文字下方的圆点，可以让文字沿着线移动，或者放到线的旁边。

不用鼠标时，可以在格式面板的“线的路径”中完成同样的操作：用数字修改每个拐角的位置，并用按钮添加拐角、反转线的方向，或者恢复自动路径。

## 绕开图形的线

格式面板中的“线条走向”决定线怎么走：绕开图形、直角、直线或曲线。绕开图形的线与两端以外的图形保持 10 像素的距离（空间不足时会更近），选择拐角最少的路径；有图形移到线上时，会立即另找路径。如果图形之间没有出路，线就从图形上穿过。

新画的线会绕开图形。在从 `.drawio` 文件打开的图中，新画的线则是直角线，因为 diagrams.net 没有这种线：在那里，绕开图形的线会显示为直角线，直接穿过中间的图形。所选的走向会保存在文件中，用本编辑器再次打开时，线又会绕开图形。

线可以穿过组合和生命线，也不会避开两端图形所在的容器，以及两端图形里面的内容。

## 流动的线

在格式面板的“流动”中选择虚线、圆点或圆环，它们就会沿着线移动，表示流向。“反向流动”会把方向反过来。文件中的写法与 diagrams.net 相同；文件里写明的时间、圆点的数量和大小都会照用。

图上方的“停止流动”按钮会让所有移动停下来。如果系统设置了减少动态效果，则一开始就不会移动。SVG 文件中也会移动，并遵循同一设置。在 PNG 文件和打印件中，圆点静止在线上。

## 手绘风格的图形

选中格式面板中的“手绘风格”后，图形或线会用略不整齐的笔画来画。“填充方式”决定内部怎么填充：斜线、交叉斜线、之字形、之字形线条、虚线、圆点或纯色。除纯色外，都能透过图形看到后面的内容。同一个图形每次画出来都一样，文字保持不变。

在 `.drawio` 文件中，这就是 diagrams.net 的草图样式，但每一笔与那里并不相同。填充线的间距、角度和粗细，以及笔画抖动的程度，都取自文件。较早的漫画样式画成普通的图形。

## 对齐、组合与图层

选中两个或更多对象时，格式面板顶部的按钮可以对齐它们的边或中心，使间距相等（至少三个），或让大小相同。对齐以所选内容整体最外侧的边为准，大小以最大的一个为准。

“次序与组合”菜单可以组合和取消组合。点按组合中的图形会选中整个组合，再点按一次则选中其中的图形。这个菜单还可以锁定所选内容：它仍然可见，但在选择“全部解锁”之前不能选中或移动。

没有选中任何内容时，格式面板会列出页面的图层。新内容放入标记的图层。图层可以隐藏、锁定、命名、前后移动，也可以连同上面的所有内容一起删除。选中内容时，同一个面板可以把它移到另一个图层。

## 按连线排列

选中两个或更多图形后，可以用“按连线排列”下面的按钮一次为它们全部找好位置：

- “从上到下排列”和“从左到右排列”按行或按列，把每个图形放在指向它的图形之后。连线成环时，其中一些线会往回走。
- “围绕起点排成环形”把连线开始的图形放在中间，其他图形放在它周围的圆环上。
- “排成一个圆”把所有图形放在一个圆上。
- “按连线聚集”把连线较多的图形放在一起，便于在大图中看出分组。
- “分开重叠的图形”只移动重叠或间距不足 10 像素的图形，并且尽量少移动。

没有选中任何内容时，会排列标记的图层中的所有图形。只选中一个容器时，排列的是容器里面的图形，容器的大小不变。锁定的图形和生命线不会移动。容器中的内容随容器一起移动，连到其中图形的线算作连到容器的线。

图形之间的线会重新找路径，手动添加的拐角不再保留；“分开重叠的图形”则保留这些拐角。点按一次“撤销”即可全部恢复。

## 容器

容器在标题下面放置图形，例如流程中的泳道，或系统的各个部分。图形列表中有标题在顶部和标题在左侧的两种容器。在格式面板中选中“可放入图形”，其他图形也可以成为容器。

把图形拖到容器上时，会出现轮廓，表示图形将放入其中；在容器外松开，图形就会移出。容器中的内容会随容器一起移动、复制和删除。拖动容器时请抓住标题：标题以外的区域用于操作其中的内容。

点按标题上的标记，可以把容器折叠到只剩标题，再点按一次则展开。折叠期间，连到其中图形的线会连到容器上。

不用鼠标时，先选中图形，再在格式面板的“所在容器”中选择容器。这个面板还可以折叠容器，并设置标题的位置和大小，以及标题以外区域的颜色。只有使用[自动布局](#自动布局)时，容器的大小才会随其中的内容变化；不使用时，空间不够请自行放大。

## 自动布局

自动布局框架把其中的图形横向或纵向排列，大小与内容一致。按钮上的文字变长时，按钮、外面的框架和旁边的图形会一起让出位置。适合制作卡片、按钮、列表和整个页面。

创建框架有三种方法：

- 从图形列表的“容器”中放置“框架（自动布局）”，再把图形拖进去。
- 选中页面上的图形，按 Shift+A，或点按“次序与组合”菜单中的“用自动布局框架包住”。框架会在原处包住图形，并沿用它们的方向和间距。
- 选中容器，在格式面板的“自动布局”中选择“排列方向”。

在框架中拖动图形，或按方向键，可以改变顺序。在框架上松开的图形会放到指针所在的位置。面板中可以设置间距、边距，以及有多余空间时的对齐方式。

“宽度方式”和“高度方式”决定图形每条边的长度：

| 选项     | 边的长度                             | 适用于               |
| -------- | ------------------------------------ | -------------------- |
| 固定     | 自己设置的长度                       | 所有图形             |
| 适应内容 | 与文字或框架中的图形一致             | 框架、矩形和文字     |
| 填满框架 | 框架中剩余空间的长度；有多个时平均分 | 框架中没有旋转的图形 |

用手拉动一条边后，它会变为“固定”。适应内容的框架不能同时被内容填满：在排列方向上选择“填满框架”时，框架的这条边会变为“固定”。

`.drawio` 文件用自有的词保存自动布局。在 diagrams.net 中打开时，所有内容都在同样的位置，但不会自动排列。

## 组件

按钮、卡片等反复使用的图形可以做成组件。修改组件后，所有页面上的副本都会随之改变。

- 选中图形、框架或多个对象，点按“次序与组合”菜单中的“创建组件”，或按 Ctrl+Alt+K。选中多个对象时，它们会成为一个组合。
- 此后制作的副本都属于这个组件：可以按 Ctrl+D，可以复制粘贴，也可以使用图形列表下方的“组件”。
- 修改副本时，只有该副本改变，其余未修改的部分仍跟随组件。

副本中修改过的内容，在组件改变后仍会保留。这是按每个值分别判断的：只改了文字的按钮，仍会采用组件的新颜色。把副本的值改回与组件相同，该值就会重新跟随组件。副本的位置、旋转、隐藏和锁定不会跟随组件。

选中副本时，可以在格式面板中显示原组件、撤销副本自己的修改，或与组件分离。选中组件时，可以为它命名，或还原为普通图形。删除组件后，副本会作为普通图形留在页面上；剪切并粘贴组件时也是如此。

组件可以有多个变体，例如可以点按的按钮和不能点按的按钮。选中组件后点按“添加变体”，下方会出现第二个，可以为它命名并随意修改。选中副本时，面板中会列出所有变体。切换到其他变体后，副本中修改过的内容（如文字）仍会保留。也可以只把某个卡片副本中的按钮换成与其他卡片不同的变体。各变体之间互不跟随：要统一换颜色，请分别修改，或让它们使用同一个[样式](#样式)。

[试用页面](#页面流程图)时，变体可以有反应。选中一个变体，在面板的“点按时”和“指针悬停时”中指定副本会变成哪个变体。以开关为例：让“关”点按后变成“开”，“开”点按后变成“关”。点按后的状态会一直保留到“重新开始”，悬停的效果在指针离开后结束。触摸屏上没有悬停，因此不要把重要内容只放在悬停状态里。如果有连线从副本出发，点按时会沿连线前进，而不会切换变体。在自己的代码中使用 `createPlayer` 时，如果组件在其他页面上，请同时传入 `diagram`。

组件中可以放入其他组件的副本，例如带按钮的卡片，但不能放入自身的副本。`.drawio` 文件用自有的词保存组件。在 diagrams.net 中打开时外观相同，但修改组件后副本不会改变。

## 样式

样式是带名称的颜色或文字。在多处使用同一个样式后，只需修改一次，所有页面上的图形都会随之改变。

- 选中图形，点按格式面板“样式”中的加号按钮，可以把填充、线条、文字颜色或文字做成样式。文字样式包含字体、大小、粗体、斜体、下划线和删除线。
- 选中其他图形，在同一位置选择样式即可使用。
- 没有选中任何内容时，面板会列出图中的所有样式，可以在这里修改、重命名或删除。

手动更改图形的颜色后，它就不再使用该样式。删除样式后，图形的外观保持不变。[组件](#组件)的副本使用与组件相同的样式。

样式属于单个图。粘贴到其他图中时，外观会保留，但样式会去除。`.drawio` 文件用自有的词保存样式。

## 表格

图形列表中有普通表格、带标题的表格，以及用来画跨部门流程的泳道表格。第一次点按选中整个表格，第二次选中单元格。按住 Shift 再点按另一个单元格，可以选中两者之间的所有单元格。

选中整个表格时，可以在格式面板中修改行数和列数，颜色会应用到所有单元格。选中单元格时，面板中会出现添加、移动、删除和选择行列的按钮，以及合并和取消合并单元格的按钮。合并后的单元格显示第一个单元格的文字；取消合并后，其他单元格的文字会恢复。

拖动单元格的右边或下边，可以改变列宽或行高，表格的大小也会随之改变。改变表格本身的大小时，变化会分摊到各个单元格。拖动单元格会移动整个表格。

在单元格中书写时按 Tab 会转到下一个单元格，在最后一个单元格则会添加一行。方向键移到相邻的单元格，Delete 清空选中的单元格。写入 `.drawio` 文件时，表格的格式与 diagrams.net 的相同。

## 图片

可以粘贴图片，把图片文件拖放到图上，或在图形列表中点按“文件中的图片”。支持 PNG、JPEG、GIF、WebP、AVIF 和 SVG。大于 400 像素的图片在页面上会缩小显示，但会原样存入文件，所以大图片会让文件变大。图片的文字显示在图片下方。

## 自己的图形

图形列表下方的“我的图形”可以保存常用的内容。在页面上选中内容（也可以是多个图形和它们之间的线），然后点按加号按钮。保存的内容和其他图形一样，点按或拖动即可放到页面上。旁边的菜单可以打开和下载图形库，也就是 diagrams.net 用来保存图形的 `.xml` 文件。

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

## 链接和数据

在格式面板的最下方，可以给图形或线加上链接、提示文字和数据。

- 链接指向一个地址，或者图中的另一页。只会打开 `http`、`https` 和 `mailto` 链接；`example.com` 会当作 `https://example.com`。其他链接保留在文件中，点击时没有任何作用。编辑时用链接旁边的按钮打开；使用 `readOnly` 时，点击图形，或者选中图形后按 Enter 即可打开。地址会在新标签页中打开。
- 指针停在图形上时会显示提示文字。没有提示文字时，显示数据。
- 数据是带名称的值，例如 `owner` 和 `Mika`。名称以字母或汉字开头，不含空格。

选中“用数据填充文字中的 %名称%”后，数据会出现在文字中：`Shop: %owner%` 显示为 `Shop: Mika`。图形自身没有的名称，会到它所在的容器中查找。`%page%` 是页面的名称，`%id%` 是图形的 id，`%%owner%` 则显示为 `%owner%`。

`drawSvg` 和下载的 SVG 会包含可以打开的链接和提示文字。数据只有用在文字或提示文字中时才会写入图片。在 `.drawio` 文件中，这些内容都保存在与 diagrams.net 相同的位置。

## 样式规则

规则会根据数据改变图形和线的外观。例如，`state` 为 `down` 的服务会变成红色，数据改变后又恢复原来的颜色。没有选中任何内容时，可以用格式面板中的“编辑规则…”打开本页的规则。

- 一条规则指定一项数据和一个条件，例如 `state` 等于 `down`，并决定符合的对象使用什么填充、线条和文字颜色，以及是否使用虚线或粗体。`label` 指文字，`link` 指链接。
- 比较文字时不区分大小写。“小于”等大小条件只适用于数字；`50%` 不算数字。
- 没有这项数据的对象视为空，因此也符合“不等于”和“为空”。
- “按数值变化颜色”让最小值到最大值之间的每个数字对应一种颜色，颜色在两种或更多种颜色之间依次过渡。
- 两条规则设置同一项时，以上面的规则为准。每页只使用前 100 条规则。

规则只改变绘制的样子。您给图形设置的外观保留在文件中，没有符合的规则时就会恢复。“在页面上添加图例”会用图形画出各种颜色的含义，这些图形不受规则影响。之后修改规则时，图例不会随之改变。

在 `.drawio` 文件中，规则保存在与 diagrams.net 相同的位置。在 diagrams.net 中创建的规则还能改变此窗口中没有的项目，例如线宽和旋转，也可以把标签作为条件。窗口中会列出规则还改变了哪些项目，图中也会照样绘制；但图片、文字边框，以及填充、线条或文字单独的不透明度不会绘制，只保留在文件中。

## 公式

文字中可以包含公式，写法与 diagrams.net 相同。公式由 [MathJax](https://www.mathjax.org) 绘制。请在应用中安装它，并传入 `mathjax`：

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

| 写法                  | 含义                                                          |
| --------------------- | ------------------------------------------------------------- |
| `\(a^2 + b^2\)`       | 行内的 TeX                                                    |
| `$$\frac{a}{b}$$`     | 独占一行的 TeX，也可以写在 `\[` 与 `\]` 之间                  |
| `` `sum_(i=1)^n i` `` | 行内的 [AsciiMath](https://asciimath.org)，写在两个反引号之间 |

公式的颜色和大小与周围文字相同，并且不会在公式中间换行。编辑图形的文字时，看到的是原文。MathJax 无法读取的公式也按原文显示。TeX 支持
AMS 的命令、用于化学式的 `\ce`，以及 `\cancel` 和 `\boldsymbol`，不支持 `\newcommand`、`\href` 和 `\color`。

从“文件”菜单下载的图片和打印结果中也有公式。公式以图形绘制，不需要字体；MathJax 没有字形的
文字（例如汉字）则使用读者设备上的字体。在代码中，请传入 `mathjax` 的返回值：

```tsx nocheck
import { mathjax } from 'meguri/math';
import { drawSvg } from 'meguri/react';

const svg = drawSvg(diagram, { formulas: await mathjax() });
```

## 查找与总览

在图上按 Ctrl+F 或点按“查找文字”，可以在所有页面的文字中查找，不区分大小写。Enter 转到下一个，Shift+Enter 转到上一个，Esc 关闭查找。隐藏或锁定的内容不会被找到。

“全图”在角落里以小图显示整个页面，并用框标出当前可见的部分。在其中点按或拖动可以移动视图。

## 键盘

页面上的所有内容都可以用键盘选中和移动。按 Tab 进入图中。

| 按键                       | 作用                                                        |
| -------------------------- | ----------------------------------------------------------- |
| Enter                      | 选中第一个图形；已选中时，在该图形上写文字                  |
| Tab、Shift+Tab             | 下一个、上一个；最后一个之后移出绘图区                      |
| 方向键                     | 移动一格网格，按住 Shift 时移动 1；在自动布局框架中改变顺序 |
| Alt+Shift+方向键           | 在该方向添加一个用线连接的图形                              |
| F2 或字母键                | 在选中的图形上写文字                                        |
| Ctrl+Enter、Esc            | 结束书写；Esc 还可以取消拖动，以及取消选择                  |
| Delete、Backspace          | 删除选中的内容以及连接到它的线                              |
| Ctrl+Z、Ctrl+Shift+Z       | 撤销、重做                                                  |
| Ctrl+C、Ctrl+X、Ctrl+V     | 复制、剪切、粘贴                                            |
| Ctrl+D、Ctrl+A             | 创建副本、全选                                              |
| Ctrl+Shift+F、Ctrl+Shift+B | 移到最前、移到最后                                          |
| Ctrl+G、Ctrl+Shift+U       | 组合、取消组合                                              |
| Shift+A                    | 用自动布局框架包住所选内容                                  |
| Ctrl+Alt+K、Ctrl+Alt+B     | 创建组件；与组件分离（选中组件时还原为普通图形）            |
| Ctrl+L                     | 锁定所选内容                                                |
| Ctrl+F                     | 查找文字                                                    |
| Shift+1                    | 显示全部                                                    |

在 Mac 上用 ⌘ 代替 Ctrl。焦点在编辑器的按钮上时，带 Ctrl 的快捷键同样有效。使用中文或日文输入法时，请按 Enter 或 F2 开始书写：用字母键开始时，第一个字母不经过输入法。复制的内容以 `.drawio` 文件的文本形式放入剪贴板。

屏幕阅读器会读出所选内容的种类、文字，以及它是全部内容中的第几个。

## 评论

把使用者的名字传给 `author` 后，可以对图中的某个位置发表评论。点按工具栏的“评论”，会列出本页的评论，图上也会显示带编号的标记。点按“添加评论”，评论会附在所选图形上；没有选中图形时，附在接下来点按的位置。附在图形上的评论会随图形移动。评论可以回复、标为已解决或重新打开，只有作者本人可以删除。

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

不传 `author` 时，只能阅读文件中已有的评论。

## 只供查看

加上 `readOnly` 后，只能缩放、查看全图、查找、切换页面、停止线的流动和下载。

```tsx file=src/Shown.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Shown({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Sign-in flow" diagram={diagram} readOnly />;
}
```

## 不用编辑器生成图片

`drawSvg` 把一页变成 SVG 文件的文本。它也可以在服务器上运行。服务器上没有可供测量的字体，所以文字宽度是估算的；可以用 `measure` 传入自己的函数。

```ts file=picture.ts
import { drawSvg, readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('plan.megu'));
await Bun.write('plan.svg', drawSvg(drawing, { page: 0, margin: 20 }));
```

`drawPng` 把一页变成 PNG 文件（`Blob`），图中的一个像素用两个像素绘制，可以用 `scale` 改变。它只能在浏览器中运行。给 `drawSvg` 或 `drawPng` 传入 `embed: true`，图片中就会带上绘图数据，可用作 `.drawio.svg` 或 `.drawio.png`。

## 大小、文字与主题

编辑器高 640 像素，可以用 `className` 改变。宽度小于 720 像素时，图形列表和格式面板会盖在图上，并且一开始是关闭的。

界面文字跟随 `UiProvider`：英文、日文或中文。`locale` 设置单个编辑器的语言，`words` 替换个别文字：`words={{ save: 'Publish' }}`。

深色主题下纸张也会变暗，图中的每种颜色都会换成与纸张对比度和原来相近的颜色：白色填充变暗，黑色线条变亮，蓝色仍是蓝色。文件中的颜色不变，格式面板的颜色栏也显示文件中的颜色。如果 `.drawio` 文件自带深色主题的颜色，就使用该颜色。背景本来就是深色的页面在两种主题下看起来相同，图片的颜色也不会改变。

没有选中任何内容时，格式面板中有“深色主题下也使用白纸”，选中后图与浅色主题下相同。在应用中传入 `paper="white"` 也有同样的效果。下载和打印始终使用白纸的颜色；要在深色页面中放图片，请使用 `drawSvg(diagram, { theme: 'dark' })`，`drawPng` 也有同样的 `theme`。

## 大型图

图形和线合计达到 300 个时，页面上只放置可见部分及其周围的内容，其余的在视图靠近时才放上去。全图、查找和保存的文件始终包含全部内容。在自己的测试中查找某个图形的元素之前，请先把它移到可见范围内。

## 不允许 WebAssembly 的页面

线的路径由一个 WebAssembly 小程序计算。它包含在脚本中，不需要另外放置文件。如果页面的 Content-Security-Policy 写有 `script-src`，请加上 `'wasm-unsafe-eval'`。

如果不允许，或浏览器无法启动该程序，编辑器仍可使用，只是线只会避开自己两端的图形，在大图中“按连线聚集”也会更慢。文件内容不受影响。

## 在服务器上

用打包工具构建应用时，样式会随编辑器一起加入。如果用 hono/jsx 在服务器上绘制页面而没有处理 CSS 的打包工具，请在页面上放一次 `<DiagramStyles />`。不构建的页面请在 `@soroe/ui/styles.css` 之后引入 `meguri/styles.css`。

## 尚未提供

云服务的图标，以及多人协作。

## 属性

<!-- props -->

| prop                | 类型                                    | 说明                                                                                                                                                                                                 |
| ------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label` \*          | `string`                                | 用几个词说明这是什么图：屏幕阅读器读出的编辑器名称。                                                                                                                                                 |
| `diagram`           | `Diagram`                               | 由 `readDiagram` 或 `newDiagram` 得到的图。如果传入的不是编辑器最后传给 `onChange` 的那一个，就会重新打开，并且不能撤销回之前的图。                                                                  |
| `defaultDiagram`    | `Diagram`                               | 初始的图，用于由编辑器自己保存图的情况。                                                                                                                                                             |
| `onChange`          | `(diagram: Diagram) => void`            | 编辑后调用：每个可以撤销的步骤调用一次，拖动过程中不调用。                                                                                                                                           |
| `onSave`            | `(diagram: Diagram) => void`            | 在图上按 Ctrl+S 或 ⌘S，以及选择菜单中的“保存”时调用。省略时没有这个菜单项，按键保持浏览器的行为。                                                                                                    |
| `onOpen`            | `() => void`                            | 选择菜单中的“打开”时调用，用于应用以自己的方式选择文件的情况。省略时打开设备上的文件。                                                                                                               |
| `ownShapes`         | `readonly OwnShape[]`                   | 用户自己的图形，显示在图形列表下方，用于由应用保存的情况。                                                                                                                                           |
| `defaultOwnShapes`  | `readonly OwnShape[]`                   | 用户自己的图形的初始值，用于由编辑器自己保存的情况。                                                                                                                                                 |
| `onOwnShapesChange` | `(shapes: readonly OwnShape[]) => void` | 保存或删除图形时调用。                                                                                                                                                                               |
| `templates`         | `readonly OwnShape[]`                   | 应用自己的模板，在“文件”菜单打开的窗口中排在自带模板之前。`drawing` 是 `.drawio` 文件的文本。                                                                                                        |
| `formulas`          | `() => Promise<Formulas>`               | 绘制文字中公式的函数：传入 `meguri/math` 的 `mathjax`。首次打开含有公式的页面时加载。省略时公式按原文显示。                                                                                          |
| `screens`           | `Screens`                               | 在图中显示真实的界面：为数据中有 `screen` 的图形生成要显示的内容，例如该页面的 `<iframe>`。双击或按 Enter 后可以操作其中的内容，点按界面以外的地方结束操作。名称来自文件，请在应用自己的列表中查找。 |
| `screenList`        | `readonly ScreenChoice[]`               | 面板“页面”一栏中可以选择的页面列表，`name` 是传给 `screens` 的名称。省略时，在图形的数据中填写页面名称。                                                                                             |
| `author`            | `string`                                | 使用者的名字，会显示在其评论上。传入后，即使在 `readOnly` 时也可以写评论。省略时只能阅读文件中的评论。评论包含在 `onChange` 收到的图中。                                                             |
| `name`              | `string`                                | 下载文件的名称，不含 `.drawio` 这样的扩展名。                                                                                                                                                        |
| `readOnly`          | `boolean`                               | 只供查看：可以移动、缩放和下载，不能修改。                                                                                                                                                           |
| `paper`             | `"theme" \| "white"`                    | 深色主题下的纸张：`theme` 使用深色纸张和与之相配的颜色，`white` 使用白纸和文件中的颜色。                                                                                                             |
| `locale`            | `string`                                | 界面文字的语言区域，例如 `ja`。省略时用 `UiProvider` 的，其次用页面的。                                                                                                                              |
| `words`             | `DiagramOwnWords`                       | 用自己的文字替换内置文字：`{ save: 'Publish' }`。                                                                                                                                                    |
| `className`         | `string`                                | 用于它在页面中的位置，例如高度。                                                                                                                                                                     |

<!-- /props -->
