# 与 AI 一起画图

Claude Code、Codex 等在代码仓库中工作的 AI 可以自己创建和修改图。图是文本文件（`.megu`），因此在没有打开应用的云端环境中也一样。AI 用一个小工具检查自己写的内容、查看图片，并确认改动的地方。

## 把工具交给 AI

1. 下载 [meguri.mjs](https://aozame-io.github.io/meguri/cli/meguri.mjs)，放进仓库（例如 `tools/`）。它是一个可以用 Node.js 或 Bun 运行的文件，无需安装其他东西。
2. 在 `CLAUDE.md` 或 `AGENTS.md` 中写上：

```md translated
图是 `docs/` 中的 `.megu` 文件。创建或修改之前，先运行 `node tools/meguri.mjs guide`。
```

之后直接提出要求即可，例如“画出订单在各服务之间的流程”，或“队列已经去掉了，请修改图”。

在同一台电脑的[应用](app.md#其他程序更改文件时)中打开文件，就能实时看到 AI 写入的内容，也可以同时自己修改。

## 向 AI 指出位置

1. 在图中选中要说明的内容。没有选中内容时，指的是整个页面。
2. 按 Ctrl+Shift+C，或在右键菜单中点按“复制“这里”给 AI”。
3. 粘贴到 Claude Code 或 Codex 的对话中，再写下要求。

粘贴的是下面这样的文字。其中的 id 与文件中的相同，AI 能准确找到位置。

```text
docs/login.megu, page "Login" id=p1
- rectangle "Send" id=send
- line "ok" id=l1: from rectangle "Send" id=send to rectangle "Home" id=home
```

## 幻灯片

也可以让 AI 制作演示用的幻灯片，例如“做 5 张幻灯片，让团队决定是否拆分订单 API，并放上 `docs/order.megu` 的结构图”。AI 用 Markdown 写文字，再用 `slides` 变成幻灯片。

```md
# Shall we split the order API?

To be decided on Friday

---

## How it would look

- Orders go on when the stock is slow

![](order.megu)

<!-- What only the speaker sees -->
```

写法[与应用中相同](slides.md#用文字写演示)。放在文字旁边的图片和图可以用名称引用：`![](order.megu#第-1-页)`、`![](plan.mmd)`、`![](screen.png)`。

修改文字或图之后，再执行同一条命令，幻灯片就会更新。手动移动的位置、更改的颜色、添加的内容和评论都会保留。

## 把图给别人看

只看图的人既不需要应用，也不需要文件。`folder` 会把文件夹里的所有图（`.megu`、`.drawio`、Mermaid）做成小页面，并附上一个列表：

```sh
node tools/meguri.mjs folder docs -o site
```

生成的文件夹可以放在任何能放文件的服务器上。看图的人可以移动、缩放、查找文字、打开链接、播放幻灯片。不能编辑，里面也没有图的文件。

加上 `--since main`，列表和图上会标出与 main 不同的地方。

### 为每个拉取请求发布

下面的例子把拉取请求中的图发布到 GitHub Pages，并在评论里写上地址。请先建立 `gh-pages` 分支，并在仓库设置的 Pages 中选择它。

::: warning 发布的内容任何人都能打开
私有仓库也一样（除非您的方案支持私有 Pages）。
:::

```yaml
name: drawings
on:
  pull_request:
    paths: ['docs/**']
permissions:
  contents: write
  pull-requests: write
concurrency: drawings
jobs:
  preview:
    # A pull request from a fork may not write
    if: github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    env:
      BASE: ${{ github.base_ref }}
      NUMBER: ${{ github.event.number }}
      GH_TOKEN: ${{ github.token }}
    steps:
      - uses: actions/checkout@v7
        with: { fetch-depth: 0 }
      - run: node tools/meguri.mjs folder docs -o /tmp/site --since "origin/$BASE"
      - name: publish
        run: |
          git worktree add pages gh-pages
          rm -rf "pages/pr-$NUMBER"
          cp -r /tmp/site "pages/pr-$NUMBER"
          cd pages
          git add .
          git -c user.name=drawings -c user.email=drawings@users.noreply.github.com commit -m "drawings of #$NUMBER" || exit 0
          git push origin gh-pages
          cd ..
          gh pr comment "$NUMBER" --edit-last --create-if-none --body "https://${GITHUB_REPOSITORY_OWNER}.github.io/${GITHUB_REPOSITORY#*/}/pr-$NUMBER/"
```

合并之后页面仍然保留。不再需要时，请从分支中删除 `pr-<编号>` 文件夹。

### 做成应用

加上 `--app "我们的图"`，打开页面的人就可以把它安装到手机或电脑上。安装后没有网络也能打开，下次联网时会更新。图标用 `--icon icon.png` 指定。

要做成像 `.exe` 那样有自己窗口的程序，把同一个文件夹交给 [@okeru/webview](https://aozame-io.github.io/okeru/webview/)。多数情况下，安装页面更简单。

```sh
bunx @okeru/webview site --id com.example.drawings
```

- 它只生成运行它的系统所用的程序。Windows、macOS、Linux 要分别运行，例如在 CI 中。
- 程序没有签名。在您用自己的证书签名之前，Windows 和 macOS 会警告下载的人。
- 它不会自动更新。

## AI 使用的命令

平时由 AI 自己选择使用，您不必记住。

| 命令                                       | 作用                                                                                                                                                                                       |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `guide`                                    | 说明图的写法和工作步骤                                                                                                                                                                     |
| `tidy plan.megu`                           | 为没有位置的内容安排位置，检查后写入文件                                                                                                                                                   |
| `check plan.megu`                          | 指出错误、重叠和放不下的文字                                                                                                                                                               |
| `draw plan.megu -o plan.png`               | 生成图片（PNG 或 SVG）                                                                                                                                                                     |
| `slides talk.md -o talk.megu`              | 用文字制作幻灯片。文字或其中的图修改后，再执行一次                                                                                                                                         |
| `changes plan.megu --since main`           | 列出与某次提交相比改动的地方                                                                                                                                                               |
| `comments plan.megu`                       | 列出人在图上写的、尚未解决的评论                                                                                                                                                           |
| `answer plan.megu <评论> "已修改"`         | 回复评论，加上 `--done` 则标记为已解决                                                                                                                                                     |
| `decisions plan.megu`                      | 列出已决定的内容、理由和反对意见                                                                                                                                                           |
| `comment plan.megu <id> "…" --as decision` | 在图形上写评论，此例为决定                                                                                                                                                                 |
| `document plan.megu -o design.md`          | 用 Markdown 生成设计文档、决定记录（`--kind decisions`）或界面一览（`--kind screens`）；再次运行时更新内容，并保留人写的文字                                                               |
| `page plan.megu -o plan.html`              | 生成一个 HTML 文件，可在 Claude 或 Codex 的应用中查看图，并列出未解决的评论、决定与理由                                                                                                    |
| `folder docs -o site`                      | 为只看图的人制作[页面文件夹](#把图给别人看)                                                                                                                                                |
| `link plan.megu`                           | 生成链接，在[应用](app.md)中打开图的副本                                                                                                                                                   |
| `take <链接> -o plan.megu`                 | 把你在应用中修改并以链接交回的图写入文件                                                                                                                                                   |
| `shapes`、`icons lambda, sqs`              | 列出图形名称，查找 AWS 图标                                                                                                                                                                |
| `project docs/shop`                        | 说明[项目文档](documents.md#项目文档与进度)的进度和遗漏。`project new docs/shop "商店"` 会创建模板，`project rtm docs/shop -o rtm.xlsx` 会导出[需求追溯矩阵](documents.md#需求追溯矩阵rtm) |

工具不会向任何地方发送内容，链接里包含整张图。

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

已有位置的内容不会移动。AI 往您排好的图里添加图形时，只会安排新的图形。文件中每个内容占一行，在拉取请求里也容易看清改动。

应用的页面也可以写得很短：页面写成 `{ "id": "login", "shape": "screen", "text": "登录" }`。通向下一页面的线写成 `"text": "点按登录 [正确时]"`，说明做什么、在什么情况下。这样写出的[页面流程图](screens.md#页面流程图)可以直接在应用中试用。

## 细节

- 图片中的文字在每台电脑上都一样：工具自带拉丁字母和日文的字体。其他文字（例如韩文）使用电脑上的字体，没有时会提示。
- 复制“这里”时，Mermaid、SQL 和 Markdown 文件中没有 id，因此用文本中的名称来指，例如 `key=users/id`。正在图中输入文字时，还会包含选中的词句。
- `draw talk.megu --page all -o talk.png` 可以把每张幻灯片变成图片。
- 只供查看的页面每个约 15 到 40 KB。`--app` 大约增加 25 KB。
