## diagrams-diagrameditor

绘制示意图的编辑器：用线连接图形，可以有一页或多页，以 `.drawio` 文件打开和保存。

- 它来自 `meguri`，是 `@najimu/ui` 之外的独立包
- 从选中图形旁边的箭头拖到另一个图形，就会用线连接；点按箭头会添加一个已连接的图形
- 双击图形可以写文字。键盘也能完成所有操作：Enter 选中第一个图形，Tab 选中下一个，方向键移动
- 编辑器不认识的内容，保存后仍原样留在文件里
- 在 `label` 中写明这是什么图，高度用 `className` 设置

## diagrams-diagrameditor--empty

一张新图。点按列表中的图形会放到中间，用鼠标也可以拖到要放的位置。

## diagrams-design--on-its-side

横放的手机高度较小：工具栏会变短，面板在图的旁边打开，而不是在下方。

## diagrams-diagrameditor--finding

按 Ctrl+F 可以查找任何一页上的文字，用其中的铅笔按钮可以替换找到的文字。角落里的全图显示页面的哪一部分正在显示。

## diagrams-files--one-bar

把图的名称和应用的按钮放进编辑器的工具栏，把应用的项目放进“文件”菜单。像设计工具一样，上方只有一栏。

## diagrams-diagrameditor--exploring

点按“沿连线浏览”，只显示一个图形以及与它相连的图形。点按其他图形即可前往，点按加号可以看到更远的图形。

## diagrams-diagrameditor--presenting

用“文件”菜单中的“演示页面”，可以把页面一页一页地铺满窗口展示，用方向键翻页。

## diagrams-slides

用 `DiagramEditor` 制作的幻灯片：大小固定的页面，可在左侧列表中添加和排序。

## diagrams-slides--charts

图表是带有数字表格的图形。表格中可以粘贴电子表格的单元格。

## diagrams-slides--coming-up

可以让图形依次出现。在面板的“依次出现”中设置出现方式，以及第几次按下时出现。

## diagrams-slides--first-slides

从“文件”菜单的“制作幻灯片”开始。按加号按钮选择版式，就会添加带有文字位置的幻灯片。

## diagrams-slides--shown-page

幻灯片可以显示同一张图的其他页面。修改原页面后，幻灯片上的画面也会随之更新。

## diagrams-slides--slide-show

用工具栏上的“演示”开始。演示时，幻灯片占满整个屏幕。单击或按方向键进入下一张，指针停下后按钮会消失。

## diagrams-slides--themes

选择主题后，所有幻灯片的颜色和字体都会统一。颜色也会成为样式，之后添加的图形也会使用。

## diagrams-slides--write-a-talk

可以用文字写出整个演示，每个 --- 之间的部分成为一张幻灯片。窗口中预先写好的草稿用于请大家一起做决定。

## diagrams-reading--finding-comments

可以按词语或作者查找评论。作者可以修改自己写的内容，标记可以拖到其他位置。

## diagrams-reading--pointing-for-an-ai

按 Ctrl+Shift+C，可以把所选位置连同文件中的 id 一起复制，粘贴到 AI 的对话中。在“评论”中可以一次复制所有未解决的评论。

## diagrams-reading--link-actions

链接可以显示或隐藏带有某个标签的对象。使用 `readOnly` 时只改变查看者的画面，图保持不变。

## diagrams-reading--finding-actions

按 Ctrl+K 可以用名称的一部分查找按钮和菜单项，按 Enter 即可执行。

## diagrams-reading--link-steps

一个链接可以依次执行多个动作。这里会依次突出显示订单的流程。可以在格式面板中添加和修改动作。

## diagrams-diagrameditor--large-as-text

按 Ctrl+Shift+Y，或使用右键菜单，把图形调整为其中文字的大小。

## diagrams-diagrameditor--texts-on-lines

一条线可以有多处文字：除了线自身的文字，还可以写在两端或沿线的任意位置。

## diagrams-files--picture-with-settings

在“文件”菜单的“导出（PNG、SVG、HTML 等）…”中，可以选择大小、边距和背景，先看效果再下载。

## diagrams-files--svg-for-every-screen

SVG 可以跟随查看者的屏幕，显示为浅色或深色。窗口中会并排显示两种效果，也可以复制代码。不常用的设置已折叠起来。

## diagrams-files--screens-as-code

界面可以导出为“HTML/CSS/JS”：点按即可进入下一个界面的网页，代码可以直接继续开发。导出之前就能在窗口中试用。

## diagrams-files--as-xml

“文件”菜单中的“以 XML 编辑…”以 `.drawio` 文件的形式显示所有页面，可以直接修改，所做的更改算作一步。

## diagrams-diagrameditor--tags

标签是多个对象共用的名称。在格式面板中，可以一次选择、隐藏或重新显示带有同一标签的所有对象。

## diagrams-diagrameditor--containers

容器中可以放置图形：把图形拖入或拖出，移动容器时其中的图形也会一起移动，点按标题上的标记可以折叠容器。

## diagrams-diagrameditor--own-shapes

“我的图形”可以保存常用的内容：选中后点按加号按钮，就可以放到任何一页上。

## diagrams-diagrameditor--sequence-diagram

“查找图形”会在所有类别的图形中查找。连接到生命线的消息会固定在松开时的高度。

## diagrams-diagrameditor--around-shapes

新画的线会绕过中间的图形；把图形移到线经过的位置时，线会改走另一条路。

## diagrams-diagrameditor--from-text

Mermaid 或 SQL 的文本会变成可以编辑的图形和线，用“文件”菜单中的“从文本生成图”粘贴文本。

## diagrams-diagrameditor--right-click

点按右键、长按或按菜单键，会显示可以对该处内容进行的操作。也可以只复制样式，再粘贴到其他图形上。

## diagrams-diagrameditor--change-of-shape

在右键菜单或格式面板中点按“更改形状”，可以把图形换成其他形状。位置、文字、连线和颜色都会保留。

## diagrams-diagrameditor--letters-of-text

输入文字时，旁边的按钮可以只把选中的文字加粗、放大或变红，其他文字保持不变。

## diagrams-diagrameditor--crossings

线条交叉时，一条线可以跨过另一条。在格式面板的“线条交叉”中选择弧形、断开或尖角等样式。

## diagrams-diagrameditor--edited-by-text

由文本生成的图，之后也可以通过文本修改。点按格式面板中的“编辑文本”，文本就会显示在图的旁边。

## diagrams-diagrameditor--tables

第一次点按选中表格，第二次选中单元格。按 Tab 会接着写下一个单元格，在最后一个单元格则会添加一行。

## diagrams-diagrameditor--templates

“文件”菜单的“从模板创建”中有可以作为起点的图。

## diagrams-diagrameditor--links-and-data

文字中的名称会用数据填充。使用 `readOnly` 时，点击图形会打开它的链接。

## diagrams-diagrameditor--formulas

文字中的公式由 MathJax 绘制。首次打开含有公式的页面时才会加载 MathJax。写法与 draw.io 相同。

## diagrams-diagrameditor--style-rules

页面的规则会根据数据改变图形和线条的颜色。在这个例子中，停止的服务显示为红色，其他服务按负载着色。

## diagrams-diagrameditor--office-network

办公室的设备以及连接它们的线缆。图形列表的“网络”中还有更多设备。

## diagrams-diagrameditor--bpmn-process

用 BPMN 绘制的业务流程。在右侧面板中可以更改所选事件、任务或网关的标记。

## diagrams-diagrameditor--auto-layout

自动布局框架的大小随其中的内容变化。按钮上的文字变长时，周围的内容会一起让出位置。

## diagrams-diagrameditor--wrapping

放不下的卡片会换到下一行。每一行都会填满，卡片不会窄于设定的宽度。

## diagrams-diagrameditor--held-to-sides

改变页面大小时，按钮始终贴在底部，输入框随之变宽，“Close”始终贴在右侧。

## diagrams-diagrameditor--components

修改组件后，它的所有副本会随之改变。副本中单独修改过的内容（如这里的商品名）会保留。副本还可以切换为其他变体，例如“售罄”按钮。

## diagrams-diagrameditor--contents

页面内容的列表。可以在这里选中、隐藏和锁定，拖动某一行可以更改顺序。

## diagrams-reading--finding-in-contents

按名称筛选内容较多的页面列表，找到的内容所在的容器会保留。

## diagrams-diagrameditor--variant-properties

组件的变体可以按多个属性区分，这里是按钮的状态和尺寸。选中副本后，每个属性都有一个列表。

## diagrams-diagrameditor--reactions

在“试用页面”中，组件会有反应：点按开关会切换状态，指针悬停在按钮上时颜色会变深。

## diagrams-diagrameditor--kits

传入 `kits` 后，可以使用其他图表中的组件和样式。有新版本时，点按“更新”，所有副本都会随之更新。

## diagrams-design--catalog-components

传入 `catalogs` 后，设计系统中的真实组件会与图形一起列出。它们在图表中与应用中完全一致，可以在面板中设置 props，也可以复制代码。

## diagrams-design--assets

在“资源”中可以打开用 Soroe 或 Storybook 生成的其他目录：可以输入网址，也可以选择电脑上的文件夹或 ZIP。传入 `onCatalogFiles` 后，由应用接收并保存这些文件。在这个示例中，无论选择什么都找不到目录。

## diagrams-diagrameditor--drawn-with-the-pen

用工具栏中的“钢笔”绘制的形状。双击形状会显示它的点，可以移动、添加，或变为平滑。

## diagrams-diagrameditor--one-shape-of-several

把选中的多个图形合成一个：合并、剪切、只保留重叠部分，或剪掉重叠部分。之后仍可移动原来的图形。

## diagrams-diagrameditor--styles

带名称的颜色和文字。没有选中任何内容时，在面板中修改其中一个，使用它的所有图形都会随之改变。

## diagrams-diagrameditor--pictures-in-frames

同一张图片的四种显示方式：显示全部、填满边框、裁剪一部分、圆形。双击图片后，可用控制点裁剪。在面板的“亮度与颜色”中，可以改变照片的颜色。

## diagrams-shapes--picture-of-html

将 HTML 按显示效果作为图片放入图中。图片保留原来的 HTML，之后可以修改并重新绘制。

## diagrams-diagrameditor--line-and-letter-spacing

行距更宽的正文，以及字间距加大或收紧的标题。可在格式面板的“行高”和“字间距”中修改。

## diagrams-diagrameditor--corners-and-shadows

圆角以像素设定，改变图形大小时保持不变；阴影可以设定颜色、位置和模糊程度。

## diagrams-diagrameditor--hand-drawn-and-flow

像手绘一样的图形，以及用移动的虚线、圆点或圆环表示流向的线。可以用按钮停止移动。

## diagrams-reading--back-to-the-drawing

图形全部移出画面时，会出现一个回到图形的按钮。

## diagrams-reading--one-scenario

传入 `scenario` 后，经过各页面的一条路线会突出显示，这条路线不经过的部分画得较淡。

## diagrams-diagrameditor--screen-flow

这是一个 `*.flow.json` 文件。传入 `screens` 后，图形中会显示应用真正的页面；传入 `screenList` 后，可以在面板中选择显示哪个页面。点按“试用页面”，可以沿着连线逐页前进。

## diagrams-diagrameditor--comments

用 `author` 传入名字后，可以对图中的某个位置发表评论、回复评论，并标为已解决。评论保存在图的文件里。

## diagrams-diagrameditor--dark-paper

深色主题下纸张也会变暗，每种颜色都会换成与纸张对比度和原来相近的颜色。`paper="white"` 则保持白纸。

## diagrams-reading--measures-and-css

供查看的图。面板显示所选内容的大小和 CSS；按住 Alt 指向另一个图形，会显示两者的距离。

## diagrams-reading--since-an-earlier-state

把以前的状态传给 `earlier` 后，面板会列出此后新增、删除和更改的内容，并在图上突出显示。

## diagrams-reading--changed-tables

查看 AI 更改了数据库的哪些地方。每个表是一项，下面列出新增的列、删除的列，以及修改过的列以前和现在的样子。

## diagrams-reading--putting-one-change-back

每项更改都有“恢复”按钮。只恢复点按的那一项，其他更改保持不变。

## diagrams-reading--changed-text

AI 在 Markdown 文件中更改的地方，会在文中原处显示以前和现在的文字。每一项都可以单独恢复。

## diagrams-reading--notes-to-build

供开发者使用的图。角上的标记表示该画面可以开发；注释和图形之间的距离会保留在图上。

## diagrams-reading--reading-a-note

有注释的图形角上会有标记，点击即可阅读。列表中的“此页面的图形”会列出已经使用的图形。

## diagrams-reading--read-only

加上 `readOnly` 后，图可以移动、缩放和下载，但不能修改。

## diagrams-design

用于设计应用界面的 `DiagramEditor`。

## diagrams-design--column-guides

带有 12 列参考线的框架。移动其中的图形或拖动它的边时，会与列对齐。导出的图片和打印结果中没有参考线。

## diagrams-seeing

用于改变图的显示方式、查找需要修正之处的 `DiagramEditor`。

## diagrams-seeing--nearly-a-style

与样式几乎相同的颜色会列出来。按一下就会使用该样式。

## diagrams-seeing--fonts-from-the-web

使用其他网站字体的图。加载时会连接该网站，因此编辑器会显示网站名称并先询问。

## diagrams-seeing--font-with-some-letters

通过链接收到的图，字体只包含图中原有的文字。格式面板会列出其中没有的文字。

## diagrams-seeing--another-font

按名称选择列表中没有的字体：本设备的字体、Google Fonts，或某个网址上的字体。

## diagrams-seeing--hard-to-read

难以看清的文字会列出来。其中一个的颜色加深到能看清为止。

## diagrams-seeing--only-the-drawing

隐藏面板，只显示图。

## diagrams-seeing--only-outlines

去掉颜色和效果，只显示图形的轮廓。

## diagrams-seeing--in-pixels

把导出为图片时的像素放大显示。

## diagrams-design--rulers-and-guides

两条边上的标尺、从标尺中拖出的参考线，以及带有行和方格的框架。移动的图形会与它们对齐。

## diagrams-design--several-at-once

为选中的所有卡片设置相同的间距、写上相同的文字，并取带编号的名称。

## diagrams-design--scale-with-lines

把 SVG 图片转换为图形，再连同线条粗细和圆角一起放大。

## diagrams-shapes--repeating

在格式面板的“重复”中，可以把一个图形沿直线或环形重复绘制。实际只有第一个图形，修改它，全部都会改变。

## diagrams-shapes--drawing-a-screen

框架工具。格式面板会列出手机等的尺寸，点按即可放置页面。在页面中绘制的内容是没有线条的面，之后仍可用字母键切换工具。

## diagrams-shapes--painted-connectors

图形之间连线的渐变，箭头也带有同样的颜色。还可以像用粉笔画的，或让一端变细。这些都在格式面板的“更多线条设置”中。

## diagrams-shapes--turned-in-space

用格式面板的“立体”，可以让图形连同其中的内容向后倾斜、向侧面转，或靠近眼前。也可以拖动旁边出现的小球来转动。

## diagrams-shapes--line-draws-itself

线可以从起点到终点逐渐画出来，箭头跟着前端移动。图形的轮廓也可以这样画出。

## diagrams-shapes--letters-as-shape

点按格式面板中的“将文字转为图形”，文字就会变成图形，可以拖动点来改变形状。在没有该字体的地方，看起来也一样。

## diagrams-shapes--shape-as-pattern

把填充的种类设为“其他图形”，就可以用页面上的另一个图形铺满。按“在图上选择”后，再按下作为图案的图形。

## diagrams-shapes--words-along-a-line

图形的文字可以沿它的轮廓排列，放在哪一侧都可以。连接图形的线上的文字，也可以沿着那条线排列。

## diagrams-design--masks

在格式面板中增加星形的角，然后把它用作图片的蒙版。图片只在星形之内可见。

## diagrams-design--grid-of-cards

把卡片排进宽度相同的列中，并让第一张卡片跨越两列。“New”标记虽在框架中，但不参与排列。价格和后面的文字大小不同，仍排在同一条线上。

## diagrams-design--asking-copies

这个组件指定了副本可以更改的内容：名称、标记，以及本身也是组件的图案。选中副本后，面板中会出现对应的栏位。

## diagrams-design--modes

白天和晚上的两张卡片。颜色、文案和标记都来自样式，在第二张卡片使用的模式中，它们各有另一个值。

## diagrams-design--sections

用分区把相关的页面框在一起。里面的页面随分区一起移动。引向分区的连线，会像标签页一样，通往其中上次看过的页面。

## diagrams-design--prototype

空白页面上会直接显示模板的入口。“应用原型”是一个小商店应用，可以马上试用页面。自己制作的页面，选中按钮并在“点按后前往”中选择去向即可连接。

## diagrams-screens

用来绘制应用页面流程的 `DiagramEditor`。

## diagrams-screens--screens-by-name

页面流程图可以从页面名称开始画。在图形列表中点按“页面”并输入名称，再按 Tab，就会出现已连好线的下一个页面。线上写明做什么，括号中写明在什么情况下。同一张图可以直接试用。

## diagrams-design--frame-sizes

同一页上并排放着大小不同的框架。在格式面板的“框架大小”中，可以按名称选择 A4、B4、手机页面、社交媒体图片等。用下面的按钮可以交换宽和高。

## diagrams-design--videos

页面中的视频。编辑时显示为带标记的图片，在“试用页面”中会播放。放在视频前面的图形，播放时也显示在前面。

## diagrams-design--timeline

图形会依次出现。在图下方的时间轴中，可以修改什么时刻发生什么变化。在“试用页面”中，页面出现时动画就会开始，GIF 中也会动。

## diagrams-design--speed-of-motion

动画速度的变化方式。可以选用现成的，也可以自定义曲线或弹簧。

## diagrams-design--worked-out

点按时改变的值可以用表达式计算，触发条件也可以写成一个完整的表达式。

## diagrams-design--screen-motion

在“试用页面”中，页面会像完成的应用一样切换。每条线都可以决定下一页面是淡入、推开上一页面，还是像对话框一样叠放在上面。

## diagrams-design--lines-as-shapes

格式面板可以由绘制的线条得到图形：线条变成填充的图形，保留端点的样式和每一段虚线。叶子的每一边都扩大了，仍然只用很少的点。

## diagrams-design--moving-along

两个页面中名称相同的图形会移动到新位置：小卡片展开成详情页面。在“试用页面”中可以从任意一个页面开始，并放在手机边框里查看。

## diagrams-design--triggers

除了点按，还可以选择其他触发方式：指针移到上面时出现菜单，按住按钮期间显示价格，拖动按钮即可下单，感谢页面过一会儿会自动关闭。

## diagrams-design--remembering

试用页面期间，样式的值会改变并被记住。点按后数量会增加，并显示丝带的文字。购物车为空时，同一个按钮会前往另一个页面。

## diagrams-design--cut-off

作为页面的框架可以隐藏超出边缘的部分。后面还有内容的一排卡片，或只露出一半的圆形，看起来都与完成的页面一样。

## diagrams-design--scrolling

可滚动的框架。在“试用页面”中，页面可以纵向滚动，其中的一排卡片可以横向滚动。框架外的标题和框架内的圆形按钮保持不动。

## diagrams-design--colors-for-each-theme

带有深色主题颜色的颜色样式：白纸上是绿色，深色纸上是琥珀色。切换目录的主题即可看到。

## diagrams-design--named-lengths

带名称的长度。这些卡片的间距、边距和圆角由两个长度决定，在样式列表中修改其中一个，所有卡片都会随之改变。

## diagrams-design--exports

用于交付的图片。每个图形都可以指定导出为哪些图片，例如两种大小的 PNG 和 SVG。通过“文件”菜单可将全部图片打包成一个 ZIP 下载。

## diagrams-design--colors-of-the-selection

选中多个图形时，格式面板会列出其中使用的颜色。修改其中一个，所有使用它的地方都会改变。

## diagrams-design--first-button

制作第一个按钮的步骤：点按列表中的图形并直接输入文字，输入颜色代码，为该颜色命名，再用右键菜单把它创建为组件。

## diagrams-design--first-screens

开始绘制应用的页面。图形列表中有手机、平板和电脑大小的框架。副本会排在旁边，在列表中点按的图形会放进所选的页面。

## diagrams-design--first-dialog

从页面画线到对话框后，在“试用页面”中，对话框会叠放在页面上。

## diagrams-reading

带 `readOnly` 的 `DiagramEditor`，用来看图。可以移动、缩放、查找和下载，链接也可以使用。

## diagrams-files

把 `DiagramEditor` 中的图作为图片、纸张和文件文本来处理。

## diagrams-files--on-paper

“打印或存为 PDF…”会询问纸张，并显示图在纸上的样子：可以放在一张纸上，也可以分成多张再拼起来。

## diagrams-files--sheets-and-background

分成 A4 纸张的页面，后面垫着另一个页面。两者都在未选中任何内容时格式面板的“纸张与背景”中设置。打印时正好按这些纸张输出。

## diagrams-files--opening-slowly

未选中任何图形时，格式面板中有“打开页面时的动作”。演示到此页面时，排列的动作会按顺序自动进行。

## diagrams-files--page-groups

把图下方的页面分成了几组。可以在页面的菜单中放入分组，点按名称即可折叠。

## diagrams-files--from-gliffy

打开 Gliffy 文件后的图，图形、颜色、文字和线条都会保留，之后可以像其他图一样修改。

## diagrams-files--text-beside

Mermaid 流程图可以从图和文本两边修改：修改文本，图会随之变化；修改图，文本也会随之变化。注释和顺序保持原样。

## diagrams-files--look-as-text

图形菜单中的“以文本编辑外观…”按 `.drawio` 文件中的写法显示外观，可以更改面板中没有的设置。

## diagrams-files--components-of-soroe

通过网址打开 Soroe 已发布的示例目录。它的组件列在“资源”中：点按即可把真实组件放到页面上，并在面板中设置 props。它需要网络，因此测试会跳过它。

## diagrams-files--from-drawio

`.drawio` 文件会按原来的样子显示，包括面板中没有对应设置的外观：类图中的分隔线、宽箭头、双线，以及文字旁的小图片。

## diagrams-files--from-plant-uml

打开 PlantUML 的 `.puml` 文件，或把文本粘贴到页面上，就会变成图形和线。活动图的泳道会并排排列。

## diagrams-files--from-gantt

Mermaid 的甘特图。把条形拖到另一天，等待它的任务会一起移动，文本中的日期也会改变。灰色是休息日。

## diagrams-files--from-c-4

Mermaid 的 C4 图。修改方框中的文字，或把方框拖到另一个边界，文本也会改变。方框的第二行是种类和所用技术。

## diagrams-files--from-charts-and-boards

Mermaid 的图表和看板：饼图、XY 图、象限图、时间线、用户旅程图和看板。修改文本，图会改变；修改图，文本也会改变。拖动一个点，数值会改变；把卡片移到另一列，它就属于那一列。

## diagrams-files--from-graphs

由文本决定位置的 Mermaid 图：Git 图、架构图、方块图、需求图和桑基图。修改文字、画线或拖动方块，文本也会改变。流的粗细由写在上面的数值决定。

## diagrams-files--from-parts

展示事物构成的 Mermaid 图：数据包、雷达图、矩形树图、文件树、韦恩图、鱼骨图、Cynefin 和沃德利地图。拖动雷达图上的点或沃德利地图中的部件，数值会随之改变。矩形树图的大小由写在上面的数值决定。

## diagrams-files--from-systems

展示谁做什么的 Mermaid 图：用例图、泳道图、智能体流程，以及 C4 的新写法。把图形从一个框拖到另一个框，文字里也会跟着移动。

## diagrams-files--from-rules

展示规则、事件、调用和数据的 Mermaid 图：事件建模、语法的铁路图、ZenUML 和 YAML。事件的名称和语法里的词也可以在图上修改，其余的在文字里修改。ZenUML、JSON 和 YAML 只用于显示。

## diagrams-files--from-markdown

Markdown 文件以阅读的形式显示。按一下段落，就可以在原处书写。没有改动的部分在文件中一个字符也不会变。

## diagrams-files--diagram-in-markdown

Markdown 文件中的每个 Mermaid 图是一个页面，页面名称取自上方最近的标题。在页面上修改图，图的文本也会随之改变。

## diagrams-files--unread-in-markdown

含有无法读取的行的 Mermaid 图会原样保留在文件中，图的下方会说明是哪一行。按一下文字改正后，它就会变成图。

## diagrams-files--from-mdx

MDX 文件可以像 Markdown 一样书写。组件标签等代码按原文显示，不会运行。

## diagrams-files--from-csv

CSV 文件会成为可以编辑的表格，按键与电子表格软件相同，也能计算、排序和筛选。没有改动的行在文件中一字不变。

## diagrams-files--looks-of-cells

数字可以显示为金额或百分比，单元格可以设置颜色和边框。拖动所选区域的角可以继续填充。

## diagrams-files--chart-of-table

表格上方的“制作图表”会在旁边的页面上生成图表。图表随表格中的数字变化，也能返回原表格。

## diagrams-files--whole-document

“文件”菜单中的“编辑整个文档”并排显示 Markdown 文件的编写视图和阅读视图。新写入的 `mermaid` 代码块会成为新的页面。

## diagrams-lines

`DiagramEditor` 中的线：连接到图形的位置，以及手绘的线。

## diagrams-lines--connection-points

图形可以有自己的连接点。选中图形时会显示这些点，用右键菜单可以在点按的位置添加。

## diagrams-lines--between-two

把列表中的图形拖到线上，它就会插入线所连接的两个图形之间。按住 Alt 点按列表中的图形，会把它与选中的图形连接起来。

## diagrams-lines--by-finger

在手机和平板上，按住列表中的图形片刻即可拿起，再拖到想放的位置。列表盖住图时，拖动期间会让开。

## diagrams-lines--drawn-by-hand

矩形、椭圆和文字工具会从一角拖到另一角，按拖出的大小绘制。没有选中内容时，也可以用 R、O、T 键选择工具。按住 Shift 时长宽相等；只点按一次，则放置通常大小的图形。

## diagrams-lines--freehand

工具栏中的“自由绘制”会按指针的移动画线。这里圈起了一个图形，但不会遮住它。

## diagrams-lines--painting

选择“自由绘制”时，可以在格式面板中换成画笔。用力按笔，笔画会变粗。还可以设为仅用笔绘制，用手指移动画面。

## diagrams-lines--rubbing-out

橡皮擦会擦掉它经过的部分：线会出现缺口，选中的图形会缺掉一块。粗细可以在格式面板中修改。

## diagrams-lines--branches

显示形状的点时，用钢笔画的线会加入该形状。线相交处的点会一起移动。

## diagrams-lines--filling-between

“填充区域”会填充被线围起来的地方，这里填充的是圆重叠的部分。颜色可以在格式面板中选择。

## diagrams-lines--building-shapes

划过图形重叠产生的各部分，它们就会合并为一个形状。按住 Alt 划过则会删除。

## diagrams-lines--first-flow

从空白的图开始绘制流程图。写着问题的菱形会随文字变大，点按旁边的箭头可以添加下一个步骤，双击连线可以在线上写下答案。

## diagrams-lines--kinds-of-lines

线的种类：双线、宽箭头、管道和条纹线。线也可以像表与表之间那样先向两侧伸出，采用等轴测图的斜度，或与图形保持间距。

## diagrams-lines--bundled-lines

“捆扎线条”让多条线并排穿过一个扎带，拖动扎带时线会跟着走。渐细箭头从起点到终点由宽变窄。

## diagrams-lines--organization-chart

“按连线排列”下面的按钮一次为所有图形找好位置：流程、树形、组织结构图、思维导图或环形。在组织结构图中，最末一级上下叠放。

## diagrams-lines--tree-by-keyboard

不用鼠标也能扩展树形图：按 Alt+Enter 在所选图形的下级添加图形，按 Alt+Shift+Enter 在同级添加，连线与其他的一致。按 Alt+方向键可以移到附近的图形。

## diagrams-lines--mind-map

从空白页面制作思维导图。按 Tab 从所选图形添加分支，按 Enter 添加同级分支。位置和颜色会自动确定，按 Ctrl+. 可折叠分支。

## diagrams-shapes

`DiagramEditor` 图形列表中的图形。

## diagrams-shapes--entities-and-signs

由实体、属性和联系组成的 ER 图，以及几个符号。通过“查找图形”可以只列出某类图所需的图形。

## diagrams-shapes--database-tables

数据库的表。选中后，格式面板会显示各列的类型、键以及引用的表。通过“文件”菜单中的“导出表（SQL、Drizzle）…”，可以导出为 PostgreSQL、MySQL 或 SQLite 的 SQL。

## diagrams-shapes--tables-as-drizzle

同样的表，写成 Drizzle 的 schema（TypeScript）。“文件”菜单中的“导出表（SQL、Drizzle）…”可以按 PostgreSQL、MySQL 或 SQLite 导出。把 schema 粘贴到页面上，就会变成表。

## diagrams-shapes--design-for-dynamo-db

DynamoDB 的设计，从“要读取什么”（访问模式）开始。每个访问模式都有一条线，指向能够回答它的键或索引；只能读取整个表（Scan）时，线是红色的。这里添加一个索引后，线会随之改变。通过“文件”菜单可以导出为 CloudFormation。

## diagrams-shapes--design-for-mongo-db

MongoDB 的设计。每个访问模式都有一条线，指向能够回答它的索引；只能读取整个集合（`COLLSCAN`）时，线是红色的。灰色的线表示字段引用哪个集合。这里添加一个索引后，线会随之改变。

## diagrams-shapes--relation-of-tables

两张表之间的连线，设置的是含义而不是外观：哪一列引用哪张表、一行可以对应多少行，以及删除被引用的行时怎么办。连线两端的符号会随之改变。

## diagrams-shapes--begin-with-a-text

在空白页面的“文件”菜单中选择“用文本编辑”，会显示一个按钮，用来从文本开始。之后文本会一直显示在图的旁边。尚未写完的 SQL 不算错误：面板会说明在哪一行中断，写完之前图不会变化。

## diagrams-shapes--meaning-of-a-drawing

把自由绘制的方框和线变成表和关系。在格式面板中点按“转为数据库表”，方框的第一行成为表名，其余各行成为列。之后仍可自由移动。点按“恢复为自由图形”，即可变回原来的图形。

## diagrams-shapes--er-diagram-of-a-sketch

由草图得到的表，旁边显示 Mermaid 写法的 ER 图文本。在“文件”菜单中选择“用文本编辑”，即可看到生成它的按钮。便笺不会放入 ER 图。修改文本时图会随之变化，修改图时文本也会随之变化。

## diagrams-shapes--sql-of-drawn-tables

手绘的表也可以有自己的 SQL：打开“文件”菜单中的“用文本编辑”，再点按“把表转为 SQL”。之后添加的表无论位于何处，都会写入 SQL。

## diagrams-shapes--tables-and-sql

生成表的 SQL 会随图中的改动而更新。点击格式面板中的“编辑文本”，SQL 就会显示在图旁边。修改 SQL 时表也会随之改变，但位置保持不变。

## diagrams-shapes--details-of-the-form

带有尺寸的图形。选中其中一个，会出现小菱形，拖动即可改变形状。在格式面板的“形状调整”中，可以用数字设置同样的尺寸。

## diagrams-shapes--lines-of-cells

只有下方有线的表格。“表格”部分的按钮可以添加或去掉所选单元格的线条；选中整个表格时，对所有单元格生效。

## diagrams-shapes--cloud-services

用不属于任何厂商的图案画出在云和集群中运行的部件。在列表中也可以用服务的名称查找。

## diagrams-shapes--logos-of-aws

用 AWS 官方徽标和分组框绘制的架构图。可以从列表的“AWS”中添加，也可以按服务名称查找。首次打开时才会加载。

## diagrams-shapes--aws-in-files

在 draw.io 中绘制的 AWS 架构图。AWS 的图标显示为官方徽标。改成红色的 Lambda 和没有对应徽标的 QuickSight 仍使用 meguri 的图案。

## diagrams-shapes--ways-to-write

竖排的文字。汉字和假名直立，拉丁字母和括号横躺。行通常从右开始，也可以从左开始。阿拉伯语等可以从右到左书写。

## diagrams-shapes--arranging-container

根据连线自动安排内部图形位置的容器，大小也随内容调整。

## diagrams-shapes--numbers-on-shapes

可以给图形和线加上自动计数的编号标签，在说明文字中就能用编号来指代。选中两个图形后，用按钮可以交换它们的位置。

## diagrams-shapes--all-forms

图形可以使用的所有形状，以及 BPMN 的标记。形状有改动时，这里的外观会随之变化。

## diagrams-design--lists

文字的每一行前可以加圆点或编号，也可以在某一项下面再缩进一级。格式面板“文字”中的按钮会把所有行变成列表。

## diagrams-design--room-for-text

放不进卡片的文字：缩小，或在几行之后截断。下面是两端对齐的文字，以及首字母显示为大写并带波浪线的文字。

## diagrams-design--pulled-gradient

在图上显示渐变的控制点。拖动即可改变中心、范围和每种颜色的位置。

## diagrams-design--gradients-and-patterns

颜色数量和角度都不受限制的渐变，以及图案，可以层层叠加。最后一个图形在格式面板中添加填充。

## diagrams-design--pictures-as-paints

叠加在图形上的图片：填满、显示全部、拉伸、转向、平铺，以及垫在渐变下面。

## diagrams-design--seen-through

模糊背后内容的卡片、模糊逐渐增强的卡片、玻璃透镜、粗糙的边缘和三种颜色的颗粒。最后一张卡片变成玻璃。

## diagrams-design--finer-letters

各行长度均衡的细体文字、首行缩进、自定粗细和颜色的下划线，以及等宽数字。最后一张卡片改为小型大写字母。

## diagrams-design--fonts-of-the-drawing

更换一张卡片的字体。用列表旁边的按钮把字体文件放入图中后，无论谁打开，文字都一样。

## diagrams-design--painted-lines

在线条颜色上叠加渐变和图案。虚线、边缘内侧或外侧的线、各边粗细不同的线都可以使用。

## diagrams-design--lines-by-hand

让线条看起来像用墨水、铅笔、干笔、粉笔、喷漆或珠子画成的。也可以让各处粗细不同，或者让线条抖动。

## diagrams-design--lines-and-corners

画在边缘内侧或外侧的线条、只有一边的线条、圆点虚线，以及各角半径不同的图形。最后一张卡片在格式面板中修改。

## diagrams-design--effects

两种颜色的阴影、内阴影、模糊、颗粒，以及重叠时颜色混合的灯光。最后一张卡片在格式面板中修改。

## diagrams-workflow

带有 `workflow` 的 `DiagramEditor`。用于绘制由应用运行的工作流，例如审批流程。

## diagrams-workflow--approval

列表中只有应用定义的步骤，面板中显示应用需要了解的所选步骤的信息。

## diagrams-workflow--mistakes

由应用决定哪些步骤可以用线连接，以及哪里还需要修正。需要修正的地方在图上有标记，也会列在面板中，点按列表中的一项即可跳转到该处。

## diagrams-workflow--progress

`DiagramView` 无需编辑器即可显示申请进行到哪一步。状态也会以文字写在步骤中，方便难以分辨颜色的人。

## diagrams-workflow--pressing

传入 `onPress` 后，每个步骤都会成为按钮，应用会收到被按下的步骤。此示例会在下方写出它的名称。

## diagrams-workflow--form-building

`DiagramCanvas` 只有图，没有工具栏和面板。此示例中，按钮和右侧的设置由应用提供，字段也用应用的组件绘制。可以按下按钮，或把它拖到表单中。

## diagrams-workflow--filling-in

`FormFields` 把组成的字段排列在填写页面上。宽度较窄时，列数会减少。

## diagrams-reading--document-of-a-drawing

可以用图的内容生成 Markdown 格式的设计文档、决定记录或界面一览。修改图后再次生成时，人写的文字会保留。

## diagrams-reading--document-in-a-folder

传入 `documentFolder` 后，文档会保存到应用的文件夹中。下次打开窗口时会自动找到该文档，更新时保留人写的文字。

## diagrams-shapes--soft-colors

新图中的图形和线按用途使用浅色。什么都没选中时，可以在格式面板中改回黑白。自己选的颜色不会改变。
