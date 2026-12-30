# 在线示例

这些示例都在浏览器中运行。无需安装，您画的内容也不会发送到任何地方。

## 画一画

- **[编辑器](https://aozame-io.github.io/meguri/demo/editor/)**：流程图、可以点击浏览的界面，以及空白页。关闭页面后修改会消失，需要保留时请下载。
- **[应用](https://aozame-io.github.io/meguri/app/)**：打开并保存电脑上的文件。打开过一次之后，离线也能使用。如何安装到电脑、iPhone 或 iPad，请看[应用的用法](app.md)。

## 嵌入应用的示例

嵌入了编辑器的小型 React 应用。修改会保留在此浏览器中。

| 示例                                                          | 内容                                                                        | 源代码                                                                                 |
| ------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [一张图](https://aozame-io.github.io/meguri/demo/react/)      | [快速开始](start.md)中的应用：打开一张图并保存                              | [`examples/react`](https://github.com/aozame-io/meguri/tree/main/examples/react)       |
| [审批流程](https://aozame-io.github.io/meguri/demo/workflow/) | 按流程推进的申请，以及修改该流程的编辑器。详见[应用中的工作流](workflow.md) | [`examples/workflow`](https://github.com/aozame-io/meguri/tree/main/examples/workflow) |

## 编辑器的全部功能

[目录](https://aozame-io.github.io/meguri/demo/catalog/)为每种图和每个工具都准备了故事，还可以修改编辑器的 props。“组件”中逐个列出了构成编辑器的输入栏、图标、评论和面板等。它用 [Soroe](https://aozame-io.github.io/soroe/) 制作，源代码在 [`packages/catalog`](https://github.com/aozame-io/meguri/tree/main/packages/catalog)。
