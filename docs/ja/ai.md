# AI と図を作る

Claude Code や Codex など、リポジトリの中で働く AI は、自分で図を作ったり直したりできます。アプリを開いていないクラウドの環境でも
同じです。図は文字のファイル（`.megu`）で、AI は小さな道具を使って、書いたものを点検し、画像で見て、変わった所を確かめます。

## AI に道具を渡す

Node.js か Bun で動く 1 つのファイルです。何も入れる必要はありません:
[meguri.mjs](https://aozame-io.github.io/meguri/cli/meguri.mjs)。リポジトリの `tools/` などに置くと、ネットワークが無くても
動きます。そして `CLAUDE.md` か `AGENTS.md` に、こう書きます:

```md translated
図は `docs/` の `.megu` ファイル。作る前や直す前に `node tools/meguri.mjs guide` を読む。
```

あとは「注文がサービスの間をどう流れるか描いて」「キューは無くなったから、図を直して」のように頼むだけです。

## AI が使うコマンド

| コマンド                                   | すること                                                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `guide`                                    | 図の書き方と、作業の進め方を出す                                                                                 |
| `tidy plan.megu`                           | 場所の決まっていないものを並べ、点検して、ファイルに書く                                                         |
| `check plan.megu`                          | 間違い、重なり、はみ出しを知らせる                                                                               |
| `draw plan.megu -o plan.png`               | 画像にする（PNG か SVG）                                                                                         |
| `slides talk.md -o talk.megu`              | 文章からスライドを作る。文章や載せた図を直したら、もう一度                                                       |
| `changes plan.megu --since main`           | 前のコミットから変わった所を出す                                                                                 |
| `comments plan.megu`                       | 人が図に書いたコメントのうち、解決していないものを並べる                                                         |
| `answer plan.megu <コメント> "直した"`     | コメントに返事をする。`--done` を付けると解決にする                                                              |
| `decisions plan.megu`                      | 決めたことを、理由と反対意見と一緒に並べる                                                                       |
| `comment plan.megu <id> "…" --as decision` | 図形にコメントを書く。この例は決定として                                                                         |
| `page plan.megu -o plan.html`              | Claude や Codex のアプリの中で図を見られる、1 つの HTML にする。解決していないコメントと、決めたことの理由も並ぶ |
| `link plan.megu`                           | 図の写しを[アプリ](./app.md)で開くリンクを作る                                                                   |
| `take <リンク> -o plan.megu`               | アプリで直してリンクで返した図を、ファイルに書く                                                                 |
| `shapes`、`icons lambda, sqs`              | 図形の名前を並べる。AWS のロゴを探す                                                                             |

道具はどこにも何も送りません。図は、まるごとリンクの中に入っています。

画像の文字は、どのコンピューターでも同じ形になります。英数字と日本語の書体は道具に入っています。韓国語などほかの文字は、そのコンピューターの書体で描き、無いときは知らせます。

同じパソコンの[アプリ](./app.md#ほかのプログラムがファイルを変えたとき)でファイルを開いておくと、AI の書いたものがその場で図に出ます。同時に自分で
直すこともできます。

## 図は短く書ける

AI が書くのは、何があって、何と何がつながるかだけです。場所は自動で決まります:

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

場所の決まっているものは動きません。人が並べた図に AI が図形を足しても、置かれるのは新しいものだけです。ファイルでは 1 つのものが
1 行なので、プルリクエストでも変わった所が読めます。

## スライド

発表用には、AI が Markdown の文章を書き、`slides` がそれをスライドにします。「注文 API を分けるかどうかをチームで決めるための 5 枚を、`docs/order.megu` の構成図を載せて作って」のように頼みます。

```md
# Shall we split the order API?

To be decided on Friday

---

## How it would look

- Orders go on when the stock is slow

![](order.megu)

<!-- What only the speaker sees -->
```

書き方は[アプリと同じ](./editor.md#発表を文章で書く)です。文章と同じ場所の画像や図は、`![](order.megu#ページ-1)`、`![](plan.mmd)`、`![](screen.png)` のように名前で載ります。文章や図を直したら、同じコマンドでスライドも新しくなります。手で動かした場所、変えた色、足したもの、コメントは残ります。`draw talk.megu --page all -o talk.png` で、1 枚ずつ画像にできます。
