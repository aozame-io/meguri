# 与 AI 一起画图

Claude Code、Codex 等在代码仓库中工作的 AI 可以自己创建和修改图，在没有打开应用的云端环境中也一样。图是文本文件（`.megu`），
AI 用一个小工具检查自己写的内容、查看图片，并确认改动的地方。

## 把工具交给 AI

它是一个可以用 Node.js 或 Bun 运行的文件，无需安装任何东西：
[meguri.mjs](https://aozame-io.github.io/meguri/cli/meguri.mjs)。放进仓库（例如 `tools/`）后，没有网络也能运行。
然后在 `CLAUDE.md` 或 `AGENTS.md` 中写上：

```md translated
图是 `docs/` 中的 `.megu` 文件。创建或修改之前，先运行 `node tools/meguri.mjs guide`。
```

之后直接提出要求即可，例如“画出订单在各服务之间的流程”，或“队列已经去掉了，请修改图”。

## AI 使用的命令

| 命令                                       | 作用                                                                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `guide`                                    | 说明图的写法和工作步骤                                                                                                       |
| `tidy plan.megu`                           | 为没有位置的内容安排位置，检查后写入文件                                                                                     |
| `check plan.megu`                          | 指出错误、重叠和放不下的文字                                                                                                 |
| `draw plan.megu -o plan.png`               | 生成图片（PNG 或 SVG）                                                                                                       |
| `changes plan.megu --since main`           | 列出与某次提交相比改动的地方                                                                                                 |
| `comments plan.megu`                       | 列出人在图上写的、尚未解决的评论                                                                                             |
| `answer plan.megu <评论> "已修改"`         | 回复评论，加上 `--done` 则标记为已解决                                                                                       |
| `decisions plan.megu`                      | 列出已决定的内容、理由和反对意见                                                                                             |
| `comment plan.megu <id> "…" --as decision` | 在图形上写评论，此例为决定                                                                                                   |
| `document plan.megu -o design.md`          | 用 Markdown 生成设计文档、决定记录（`--kind decisions`）或界面一览（`--kind screens`）；再次运行时更新内容，并保留人写的文字 |
| `page plan.megu -o plan.html`              | 生成一个 HTML 文件，可在 Claude 或 Codex 的应用中查看图，并列出未解决的评论、决定与理由                                      |
| `link plan.megu`                           | 生成链接，在[应用](./app.md)中打开图的副本                                                                                   |
| `take <链接> -o plan.megu`                 | 把你在应用中修改并以链接交回的图写入文件                                                                                     |
| `shapes`、`icons lambda, sqs`              | 列出图形名称，查找 AWS 图标                                                                                                  |

工具不会向任何地方发送内容，整张图都在链接里。

图片中的文字在每台电脑上都一样：工具自带拉丁字母和日文的字体。其他文字（例如韩文）使用电脑上的字体，没有时会提示。

在同一台电脑的[应用](./app.md#其他程序更改文件时)中打开文件，就能实时看到 AI 写入的内容，也可以同时自己修改。

## 图可以写得很短

AI 只需写出有什么、什么与什么相连，位置会自动决定：

```json
{
  "type": "meguri",
  "version": 1,
  "pages": [
    {
      "id": "order",
      "name": "Order",
      "arrange": "right",
      "things": [
        { "id": "user", "shape": "person", "text": "Customer" },
        { "id": "api", "text": "Order API" },
        { "id": "db", "shape": "cylinder", "text": "Orders" },
        { "from": "user", "to": "api", "text": "orders" },
        { "from": "api", "to": "db" }
      ]
    }
  ]
}
```

已有位置的内容不会移动。AI 往你排好的图里添加图形时，只会安排新的图形。文件中每个内容占一行，在拉取请求里也容易看清改动。
