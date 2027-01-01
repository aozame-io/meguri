# Drawing with an AI

Claude Code, Codex and other AIs that work in a repository can make and change drawings by themselves. A drawing is a text file (`.megu`), so this also works in the cloud, where no app is open. A small tool lets the AI check what it wrote, look at a picture of it, and see what has changed.

## Give the tool to the AI

1. Download [meguri.mjs](https://aozame-io.github.io/meguri/cli/meguri.mjs) and put it in your repository, such as in `tools/`. It is one file for Node.js or Bun, with nothing else to install.
2. Write into `CLAUDE.md` or `AGENTS.md`:

```md translated
Drawings are the `.megu` files in `docs/`. Before you make or change one, run `node tools/meguri.mjs guide`.
```

Now ask for what you want: “draw how an order goes through our services”, or “the queue is gone, put the drawing right”.

With the file open in the [app](app.md#when-another-program-changes-the-file) on the same computer, you see what the AI writes as it goes. You can change the drawing at the same time.

## Point an AI to a part

1. Choose what you mean in the drawing. With nothing chosen it is the page.
2. Press Ctrl+Shift+C, or “Copy “here” for the AI” in the menu of the right button.
3. Paste it into the chat of Claude Code or Codex, and write what you want of it.

You paste a text like this. The ids are those in the file, so the AI finds the place:

```text
docs/login.megu, page "Login" id=p1
- rectangle "Send" id=send
- line "ok" id=l1: from rectangle "Send" id=send to rectangle "Home" id=home
```

## Slides

You can ask for slides too, such as “five slides that let the team decide whether to split the order API, with the plan from `docs/order.megu`”. The AI writes a text in Markdown, and `slides` makes the slides of it.

```md
# Shall we split the order API?

To be decided on Friday

---

## How it would look

- Orders go on when the stock is slow

![](order.megu)

<!-- What only the speaker sees -->
```

The text is written [as in the app](slides.md#a-talk-as-a-text). A picture or a diagram beside the text comes along by its name: `![](order.megu#Page-1)`, `![](plan.mmd)`, `![](screen.png)`.

After a change of the text or of the diagram, the same command brings the slides up to date. What you moved, colored or added by hand stays, and so do comments.

## Show drawings to others

People who only look need neither the app nor the file. `folder` makes small pages of all drawings in a folder (`.megu`, `.drawio` and Mermaid), with a list that leads to them:

```sh
node tools/meguri.mjs folder docs -o site
```

Put the folder on any server of files. Readers can move, zoom and search a drawing, follow its links and go through its slides. Nothing can be changed there, and the file of the drawing is not in it.

With `--since main` the list says what is not as it is there, and those drawings show it.

### For each pull request

This publishes the drawings of a pull request on GitHub Pages, and writes the address below it. First make a branch `gh-pages`, and choose it in the settings of the repository under Pages.

::: warning Everybody can open what is published there
That is so for a private repository too, unless your plan has private Pages.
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

The pages stay after the merge. Remove the folder `pr-<number>` from the branch when nobody needs it.

### As an app

With `--app "Our drawings"`, whoever opens the pages can install them on a phone or a computer. They open without a network then, and are up to date the next time that there is one. `--icon icon.png` gives them an icon.

For a program with a window of its own, such as an `.exe`, give the same folder to [@okeru/webview](https://aozame-io.github.io/okeru/webview/). For most, the installed pages are the simpler way.

```sh
bunx @okeru/webview site --id com.example.drawings
```

- It makes one for the system that it runs on. Windows, macOS and Linux each need a run of their own, as in CI.
- It is not signed. Windows and macOS warn whoever downloads it, until you sign it with a certificate of yours.
- It does not renew itself.

## What the AI does with it

The AI chooses these commands by itself. You need not know them.

| Command                                    | What it does                                                                                                                                                                                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guide`                                    | says how a drawing is written, and how to work on one                                                                                                                                                                                                |
| `tidy plan.megu`                           | gives places to what has none, checks, and writes the file                                                                                                                                                                                           |
| `check plan.megu`                          | says what is wrong, what lies on something else, and what does not fit                                                                                                                                                                               |
| `draw plan.megu -o plan.png`               | makes a picture, as PNG or SVG                                                                                                                                                                                                                       |
| `slides talk.md -o talk.megu`              | makes slides of a text, and again when the text or a diagram in them changes                                                                                                                                                                         |
| `changes plan.megu --since main`           | says what is not as it was at a commit                                                                                                                                                                                                               |
| `comments plan.megu`                       | lists what people wrote on the drawing and is not settled                                                                                                                                                                                            |
| `answer plan.megu <comment> "Done."`       | answers a comment, and settles it with `--done`                                                                                                                                                                                                      |
| `decisions plan.megu`                      | lists what was decided and why, with the objections                                                                                                                                                                                                  |
| `comment plan.megu <id> "…" --as decision` | writes a comment on a shape, here with what was decided                                                                                                                                                                                              |
| `document plan.megu -o design.md`          | writes a design, the decisions (`--kind decisions`) or the screens (`--kind screens`) as Markdown, and renews it later without touching what people wrote                                                                                            |
| `page plan.megu -o plan.html`              | makes one HTML file to watch the drawing in the app of Claude or Codex, and to read the open comments and the decisions                                                                                                                              |
| `folder docs -o site`                      | makes a [folder of pages](#show-drawings-to-others) for those who only look                                                                                                                                                                          |
| `link plan.megu`                           | makes a link that opens a copy of the drawing in the [app](app.md)                                                                                                                                                                                   |
| `take <link> -o plan.megu`                 | writes the drawing that you changed in the app and gave back as a link                                                                                                                                                                               |
| `shapes`, `icons lambda, sqs`              | lists the shapes, and finds logos of AWS                                                                                                                                                                                                             |
| `project docs/shop`                        | says how far a [project](documents.md#the-documents-of-a-project) is, and what is missing. `project new docs/shop "Shop"` begins one, `project rtm docs/shop -o rtm.xlsx` writes its [traceability matrix](documents.md#the-traceability-matrix-rtm) |

The tool sends nothing anywhere. A link has the whole drawing in it.

## A drawing is short to write

The AI says what there is and what is joined. The places are found:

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

What has a place keeps it. When the AI adds a shape to a drawing that you arranged, only the new one is put somewhere. Each thing has a line of its own in the file, so a change is easy to read in a pull request.

Screens of an app are short too: `{ "id": "login", "shape": "screen", "text": "Sign in" }`. The line to the next one has `"text": "Press Sign in [it worked]"`, what is done and when. Such a [flow](screens.md#screen-flows) can be tried in the app as it is.

## Fine points

- Pictures look the same on every computer: the tool brings fonts for Latin and Japanese letters. For others, such as Korean, it takes a font of the computer, and says when there is none.
- In a file of Mermaid, SQL or Markdown there are no ids, so “here” says what the text calls the part: `key=users/id`. While you type a text in the drawing, it says which words of it are marked.
- `draw talk.megu --page all -o talk.png` makes a picture of each slide.
- A page for those who only look is about 15 to 40 KB. `--app` adds about 25 KB.
