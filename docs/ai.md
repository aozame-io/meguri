# Drawing with an AI

Claude Code, Codex and other AIs that work in a repository can make and change drawings by themselves, also in the cloud
where no app is open. A drawing is a text file (`.megu`), and a small tool lets the AI check what it wrote, look at a
picture of it, and see what has changed.

## Give the tool to the AI

It is one file for Node.js or Bun, with nothing to install:
[meguri.mjs](https://aozame-io.github.io/meguri/cli/meguri.mjs). Put it in your repository, such as in `tools/`, and it
works without a network. Then write into `CLAUDE.md` or `AGENTS.md`:

```md translated
Drawings are the `.megu` files in `docs/`. Before you make or change one, run `node tools/meguri.mjs guide`.
```

Now ask for what you want: “draw how an order goes through our services”, or “the queue is gone, put the drawing right”.

## What the AI does with it

| Command                                    | What it does                                                                                                            |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `guide`                                    | says how a drawing is written, and how to work on one                                                                   |
| `tidy plan.megu`                           | gives places to what has none, checks, and writes the file                                                              |
| `check plan.megu`                          | says what is wrong, what lies on something else, and what does not fit                                                  |
| `draw plan.megu -o plan.png`               | makes a picture, as PNG or SVG                                                                                          |
| `slides talk.md -o talk.megu`              | makes slides of a text, and again when the text or a diagram in them changes                                            |
| `changes plan.megu --since main`           | says what is not as it was at a commit                                                                                  |
| `comments plan.megu`                       | lists what people wrote on the drawing and is not settled                                                               |
| `answer plan.megu <comment> "Done."`       | answers a comment, and settles it with `--done`                                                                         |
| `decisions plan.megu`                      | lists what was decided and why, with the objections                                                                     |
| `comment plan.megu <id> "…" --as decision` | writes a comment on a shape, here with what was decided                                                                 |
| `page plan.megu -o plan.html`              | makes one HTML file to watch the drawing in the app of Claude or Codex, and to read the open comments and the decisions |
| `link plan.megu`                           | makes a link that opens a copy of the drawing in the [app](./app.md)                                                    |
| `take <link> -o plan.megu`                 | writes the drawing that you changed in the app and gave back as a link                                                  |
| `shapes`, `icons lambda, sqs`              | lists the shapes, and finds logos of AWS                                                                                |

The tool sends nothing anywhere: the whole drawing is in the link itself.

Pictures look the same on every computer: the tool brings fonts for Latin and Japanese letters. For others, such as Korean, it
takes a font of the computer, and says when there is none.

With the file open in the [app](./app.md#when-another-program-changes-the-file) on the same computer, you see what the AI writes
as it goes, and can change the drawing at the same time.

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

What has a place keeps it. When the AI adds a shape to a drawing that you arranged, only the new one is put somewhere. Each
thing has a line of its own in the file, so a change is easy to read in a pull request.

## Slides

For a talk, the AI writes a text in Markdown, and `slides` makes the slides of it. Ask for “five slides that let the team
decide whether to split the order API, with the plan from `docs/order.megu`”.

```md
# Shall we split the order API?

To be decided on Friday

---

## How it would look

- Orders go on when the stock is slow

![](order.megu)

<!-- What only the speaker sees -->
```

The text is written [as in the app](./editor.md#a-talk-as-a-text). A picture or a diagram beside the text comes along by its
name: `![](order.megu#Page-1)`, `![](plan.mmd)`, `![](screen.png)`. After a change of the text or of the diagram, the same
command brings the slides up to date. What you moved, colored or added by hand stays, and so do comments.
`draw talk.megu --page all -o talk.png` makes a picture of each slide.
