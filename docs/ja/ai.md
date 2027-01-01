# AI と図を作る

Claude Code や Codex など、リポジトリの中で働く AI は、自分で図を作ったり直したりできます。図は文字のファイル（`.megu`）なので、アプリを開いていないクラウドの環境でも同じです。AI は小さな道具を使って、書いたものを点検し、画像で見て、変わった所を確かめます。

## AI に道具を渡す

1. [meguri.mjs](https://aozame-io.github.io/meguri/cli/meguri.mjs) をダウンロードして、リポジトリの `tools/` などに置きます。Node.js か Bun で動く 1 つのファイルで、ほかに何も入れる必要はありません。
2. `CLAUDE.md` か `AGENTS.md` に、こう書きます。

```md translated
図は `docs/` の `.megu` ファイル。作る前や直す前に `node tools/meguri.mjs guide` を読む。
```

あとは「注文がサービスの間をどう流れるか描いて」「キューは無くなったから、図を直して」のように頼むだけです。

同じパソコンの[アプリ](app.md#ほかのプログラムがファイルを変えたとき)でファイルを開いておくと、AI の書いたものがその場で図に出ます。同時に自分で直すこともできます。

## AI に「ここ」と伝える

1. 図の中で、伝えたい所を選びます。何も選んでいなければ、ページ全体を指します。
2. Ctrl+Shift+C を押すか、右クリックのメニューの「AI用に「ここ」をコピー」を押します。
3. Claude Code や Codex のチャットに貼り、続けてしてほしいことを書きます。

貼り付けるのは、次のような文字です。id はファイルにあるものと同じなので、AI は場所を迷わず見つけられます。

```text
docs/login.megu, page "Login" id=p1
- rectangle "Send" id=send
- line "ok" id=l1: from rectangle "Send" id=send to rectangle "Home" id=home
```

## スライド

発表用のスライドも頼めます。「注文 API を分けるかどうかをチームで決めるための 5 枚を、`docs/order.megu` の構成図を載せて作って」のように書きます。AI が Markdown の文章を書き、`slides` がそれをスライドにします。

```md
# Shall we split the order API?

To be decided on Friday

---

## How it would look

- Orders go on when the stock is slow

![](order.megu)

<!-- What only the speaker sees -->
```

書き方は[アプリと同じ](slides.md#発表を文章で書く)です。文章と同じ場所の画像や図は、`![](order.megu#ページ-1)`、`![](plan.mmd)`、`![](screen.png)` のように名前で載ります。

文章や図を直したら、同じコマンドでスライドも新しくなります。手で動かした場所、変えた色、足したもの、コメントは残ります。

## 図をほかの人に見せる

見るだけの人には、アプリもファイルも要りません。`folder` は、フォルダーの中の図（`.megu`、`.drawio`、Mermaid）を全部、軽いページにします。一覧のページも付きます。

```sh
node tools/meguri.mjs folder docs -o site
```

できたフォルダーは、ファイルを置けるサーバーならどこにでも置けます。見る人は、動かす、拡大する、文字を探す、リンクをたどる、スライドを進めることができます。編集はできず、図のファイルも入っていません。

`--since main` を付けると、main から変わった所が一覧と図に出ます。

### プルリクエストごとに公開する

プルリクエストの図を GitHub Pages に置いて、アドレスをコメントに書く例です。先に `gh-pages` というブランチを作り、リポジトリの設定の Pages で選んでおきます。

::: warning 公開したものは、誰でも開けます
非公開のリポジトリでも同じです（Pages を非公開にできるプランを除く）。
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

マージしたあとも、ページは残ります。要らなくなったら、ブランチから `pr-<番号>` のフォルダーを消してください。

### アプリにする

`--app "図のまとめ"` を付けると、開いた人がスマホやパソコンにインストールできます。通信が無くても開け、次につながったときに新しくなります。アイコンは `--icon icon.png` で選べます。

`.exe` のように自分の窓で開くプログラムにするには、同じフォルダーを [@okeru/webview](https://aozame-io.github.io/okeru/webview/) に渡します。ほとんどの場合は、ページをインストールしてもらう方が簡単です。

```sh
bunx @okeru/webview site --id com.example.drawings
```

- 動かしたパソコンの OS のものだけができます。Windows、macOS、Linux の分は、CI などでそれぞれ動かしてください。
- 署名は付きません。自分の証明書で署名するまで、ダウンロードした人に Windows と macOS が警告を出します。
- 自動の更新はありません。

## AI が使うコマンド

ふだんは AI が選んで使うので、覚える必要はありません。

| コマンド                                   | すること                                                                                                                                                                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guide`                                    | 図の書き方と、作業の進め方を出す                                                                                                                                                                                       |
| `tidy plan.megu`                           | 場所の決まっていないものを並べ、点検して、ファイルに書く                                                                                                                                                               |
| `check plan.megu`                          | 間違い、重なり、はみ出しを知らせる                                                                                                                                                                                     |
| `draw plan.megu -o plan.png`               | 画像にする（PNG か SVG）                                                                                                                                                                                               |
| `slides talk.md -o talk.megu`              | 文章からスライドを作る。文章や載せた図を直したら、もう一度                                                                                                                                                             |
| `changes plan.megu --since main`           | 前のコミットから変わった所を出す                                                                                                                                                                                       |
| `comments plan.megu`                       | 人が図に書いたコメントのうち、解決していないものを並べる                                                                                                                                                               |
| `answer plan.megu <コメント> "直した"`     | コメントに返事をする。`--done` を付けると解決にする                                                                                                                                                                    |
| `decisions plan.megu`                      | 決めたことを、理由と反対意見と一緒に並べる                                                                                                                                                                             |
| `comment plan.megu <id> "…" --as decision` | 図形にコメントを書く。この例は決定として                                                                                                                                                                               |
| `document plan.megu -o design.md`          | 設計書、決めたことの記録（`--kind decisions`）、画面の一覧（`--kind screens`）を Markdown で作る。もう一度使うと、人の文章を残して新しくする                                                                           |
| `page plan.megu -o plan.html`              | Claude や Codex のアプリの中で図を見られる、1 つの HTML にする。解決していないコメントと、決めたことの理由も並ぶ                                                                                                       |
| `folder docs -o site`                      | 見るだけの人のための[ページのフォルダー](#図をほかの人に見せる)を作る                                                                                                                                                  |
| `link plan.megu`                           | 図の写しを[アプリ](app.md)で開くリンクを作る                                                                                                                                                                           |
| `take <リンク> -o plan.megu`               | アプリで直してリンクで返した図を、ファイルに書く                                                                                                                                                                       |
| `shapes`、`icons lambda, sqs`              | 図形の名前を並べる。AWS のロゴを探す                                                                                                                                                                                   |
| `project docs/shop`                        | [開発の資料](documents.md#開発の資料と進み具合)の進み具合と、抜けを知らせる。`project new docs/shop "店"` でひな形を作り、`project rtm docs/shop -o rtm.xlsx` で[要件の対応表](documents.md#要件の対応表rtm)を書き出す |

道具はどこにも何も送りません。リンクには、図がまるごと入っています。

## 図は短く書ける

AI が書くのは、何があって、何と何がつながるかだけです。場所は自動で決まります。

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

場所の決まっているものは動きません。人が並べた図に AI が図形を足しても、置かれるのは新しいものだけです。ファイルでは 1 つのものが 1 行なので、プルリクエストでも変わった所が読めます。

アプリの画面も短く書けます。画面は `{ "id": "login", "shape": "screen", "text": "ログイン" }` です。次の画面への線には、`"text": "ログインを押す [正しいとき]"` のように、することと、どんなときかを書きます。こうして書いた[画面遷移図](screens.md#画面遷移図)は、アプリでそのまま試せます。

## 細かい決まり

- 画像の文字は、どのコンピューターでも同じ形になります。英数字と日本語の書体は道具に入っています。韓国語などほかの文字は、そのコンピューターの書体で描き、無いときは知らせます。
- 「ここ」をコピーするとき、Mermaid、SQL、Markdown のファイルには id が無いので、`key=users/id` のように、文の中での名前で指します。図の文字を書いている途中なら、選んでいる言葉も入ります。
- `draw talk.megu --page all -o talk.png` で、スライドを 1 枚ずつ画像にできます。
- 見るだけのページは、1 つ 15〜40 KB ほどです。`--app` で増えるのは 25 KB ほどです。
