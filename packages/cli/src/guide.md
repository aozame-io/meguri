# Drawings of meguri, for an AI

A drawing is a text file, `.megu`: JSON with one line for each thing. Edit it as any other file. `meguri` stands here for `node meguri.mjs`.

## How to work

1. Write or edit the file. Leave out places (`box`) and the ids of lines: they are found.
2. `meguri tidy plan.megu` gives places to what has none, checks, and writes the file. It says what is wrong with ids: `look` is what cannot be read well, such as a text on a line that lies on something; `error` has to be put right, or the file is not written.
3. `meguri draw plan.megu -o /tmp/plan.png`, then look at the picture (`--page` draws another page). Put right what cannot be read, and draw again.
4. `meguri changes plan.megu` says what is not as in the last commit. Only what you meant to change should be there.

Change only the lines of what you were asked to change. Keep the ids, and the places that are there: people know the drawing by them, and point at things with them. To put something between two shapes, take the line between them out, and add the shape without a `box` and its two lines: `tidy` finds the room.

To begin from a text you know already: write Mermaid, PlantUML or `CREATE TABLE`, or take the schema of Drizzle in the code (`meguri tidy src/schema.ts -o schema.megu`), and `meguri tidy plan.mmd -o plan.megu`. A `.mmd` or `.sql` file alone also opens in the app, when nobody cares about places and colors. Tables of a database are best begun from SQL, or from the schema of Drizzle where the project has one. When that text changes, run the same command again: colors, comments and what somebody moved by hand stay; as long as nobody moved anything, tables may be laid out anew. So change the text, and not the tables in the drawing.

A design for DynamoDB is a text too, `shop.dynamo`. It begins with what is to be read, and `tidy` says which key answers each pattern: `look` tells of a `Scan` (nothing answers it), a filter, or a key that takes all requests. Put the keys right in the text, and run it again.

```text
dynamodb

reads Access patterns
  Orders of a customer: Order by customerId sorted orderedAt desc
  Customer with orders: Customer + Order by customerId

table Shop
  key: PK, SK
  GSI1: status, orderedAt (KEYS_ONLY)

item Customer
  PK = CUSTOMER#{customerId}
  SK = #PROFILE

item Order
  PK = CUSTOMER#{customerId}
  SK = ORDER#{orderedAt}
  status: S
  orderedAt: S
```

`by a, b..` is what is known, `..` a range. `local LSI1: PK, at` is a local index. The JSON of CloudFormation or of `describe-table` opens as well, without patterns and items.

One for MongoDB is `shop.mongo`, and says of each pattern `IXSCAN` or `COLLSCAN` (no index finds it). In an index, put the known fields first, then the order, then the ranges.

```text
mongodb

reads Access patterns
  Orders of a customer: orders by customerId, orderedAt.. sorted orderedAt desc
  An order with its customer: orders + customers by _id

collection customers
  _id: objectId
  email: string (required)
  index email (unique)

collection orders
  _id: objectId
  customerId: objectId -> customers
  orderedAt: date
  lines: object[]
  lines.quantity: int
  index customerId, orderedAt desc
```

## The file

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
        { "id": "shop", "shape": "swimlane", "text": "Shop" },
        {
          "id": "api",
          "parent": "shop",
          "text": "Order API",
          "look": { "fill": "#dae8fc", "stroke": "#6c8ebf" }
        },
        { "id": "db", "parent": "shop", "shape": "cylinder", "text": "Orders" },
        { "from": "user", "to": "api", "text": "orders" },
        { "from": "api", "to": "db", "end": "open", "look": { "dash": [3, 3] } }
      ]
    }
  ]
}
```

- Ids are short words that say what a thing is. Each is there once on a page.
- `arrange` is the way the lines lead: `right`, `down`, `left` or `up`. It is for things without a place, and gone once they have one.
- Later things lie over earlier ones. What lies in another has that as its `parent`, and its `box` is counted from the corner of the parent.

A shape: `id`, `shape` (`rectangle` if left out; `meguri shapes` lists all), `text`, and when you want them:

- `box`: `[x, y, width, height]`. `[width, height]` gives the size and leaves the place open. Left out, it is as large as its text needs, and stands beside what it is joined with.
- `look`: `fill`, `stroke` (a color such as `#dae8fc`, or `null` for none), `strokeWidth`, `dash` (`[3, 3]`), `rounded`, `shadow`, `opacity`.
- `textLook`: `family` (a font; leave it out unless you were asked for one), `size`, `color`, `bold`, `italic`, `align` (`left`, `center`, `right`), `valign` (`top`, `middle`, `bottom`).
- `text` with several looks is a list: `[{ "text": "Total ", "bold": true }, { "text": "12" }]`. A line break is `\n`.
- `stack` puts what lies in it into a row or a column by itself: `{ "way": "down", "gap": 8 }`.
- `icon`: a logo. `meguri icons lambda, sqs, cloud frame` finds the names, such as `"icon": "aws:Lambda"`; others can lie in a frame, such as `aws:frame-cloud`. Where there is none, take a plain shape with the name. `tidy` puts the picture in. The name stands below it, so `arrange` such a page `right`: lines that lead down go through the names.
- `link`, `tooltip`, and `data` (`[["owner", "Ada"]]`).

`fonts` and `pictures` at the end of the file are long lines of data. Leave them as they are, and do not print them.

Good forms: `rectangle`, `swimlane` (a box with a title that others lie in), `ellipse`, `rhombus` (a question), `cylinder` (stored data), `person`, `cloud`, `document`, `note`, `text` (only words), `hexagon`, `parallelogram`.

A line: `from` and `to` are ids, or `{ "point": [x, y] }`. It has an arrow at its end and goes around shapes. When you want them: `text`, `start` and `end` (`none`, `classic`, `open`, `block`, `blockHollow`, `diamond`, `oval`, `ERone`, `ERmany`), `route` (`around`, `orthogonal`, `straight`), `leans` (`across`: it leaves and comes in at the sides, `down`: at the top and bottom), `look` as above.

A page can be a table instead of a drawing. It has `cells`, and nothing in `things`:

```json
{
  "id": "costs",
  "name": "Costs",
  "things": [],
  "cells": {
    "rows": [
      ["Item", "Cost"],
      ["Rent", "900"],
      ["Sum", "=SUM(B2:B2)"]
    ]
  }
}
```

Each cell is a text, also a number. The first row names the columns. A text that begins with `=` is a sum as in a spreadsheet. How cells look stands beside the rows: `"looks": [{ "cells": "B2:B3", "number": "$", "digits": 0, "fill": "#d8f0dc", "lines": "b" }]`. `number` is `,`, `%`, `¥`, `$`, `€` or `£`, and `lines` are the sides `t`, `r`, `b` and `l`, in this order. For a table alone, a `.csv` file is enough: the app opens and saves it.

After `tidy` the lines are longer, since all of it is written out. Lines that you add may be short again.

## The screens of an app

```json
{ "id": "login", "shape": "screen", "text": "Sign in" },
{ "id": "go", "parent": "login", "text": "Sign in" },
{ "id": "home", "shape": "screen", "text": "Home" },
{ "id": "failed", "shape": "screen", "text": "Not signed in" },
{ "from": "go", "to": "home", "text": "Press Sign in [it worked]" },
{ "from": "go", "to": "failed", "text": "Press Sign in [wrong password]" }
```

- `screen` is a small box with a name. `phoneScreen`, `tabletScreen`, `desktopScreen` and `dialogScreen` are as large as the real ones. A name alone is enough; what is on a screen has it as its `parent`.
- The text of a line is what is done, and in brackets when it leads this way. The line is also the way in “Try the screens” of the app: nothing else has to be written. Begin it at the button, or at the screen itself.
- Take `"arrange": "right"`. Lines that lead back go below the row by themselves.
- `look` tells a screen that no line leads to. Where that is meant so, as for a second place to begin, give both that one and the first one `"starts": true`.

## Slides

For a talk, write Markdown and `meguri slides talk.md -o talk.megu`, then `meguri draw talk.megu --page all -o /tmp/talk.png` and look at each picture. To change the talk, change the text and run both again: what people moved, colored or added stays. Do not edit in the drawing what the text says.

```md
# Shall we split the order API?

To be decided on Friday, by the team

---

## How it would look

- Orders go on when the stock is slow

![](order.megu#Order)

<!-- What only the speaker sees -->
```

- `---` alone on a line begins the next slide. Each has a `##` title; `#` with a line or two is a title slide or a section, and a sentence without a heading is written large.
- `###` headings stand beside each other as columns. Tables, lists and blocks of `mermaid`, `plantuml` and `sql` are drawn.
- `![](order.megu#Order)` shows a page of a drawing, `![](plan.mmd)` a text, `![](#Order)` a page that is in `talk.megu` already, `![](screen.png)` a picture. Show the drawing that the project has instead of drawing it once more, and run `slides` again after it changes.
- At the very top, `theme: sea` between two lines of `---` chooses the theme: `plain`, `night`, `forest`, `sea`, `dusk`, `graphite`. `size: 4:3` is for old projectors.
- One thought for each slide, up to five points, and a table of up to four columns. To let people decide: what is wrong today, with numbers; what could be done, and what each costs; how the one you would take looks; and at the end the questions to be answered.

In a file by hand, a page with `"slide": { "width": 1280, "height": 720 }` is a slide, its `notes` are for the speaker, and a shape `image` with `"shows": "order"` is a picture of the page with that id.

## So that it can be read

- At most about 15 shapes on a page. More go on another page, or into another file.
- Short names in shapes, and what happens on the lines.
- One color for one meaning, two or three in all, and light fills with dark text.

When `look` says that lines or texts lie on each other: give the line `leans` or take it out, move one shape by its `box`, or shorten the text. Where many lines lead back, put the steps of the way back into a row of their own. New shapes never move those that are there, so where it is narrow they may land further away.

## With people

- `meguri page plan.megu -o plan.html` makes one HTML file to look at the drawing: it moves, zooms, and marks what has changed (`--since <commit>` says since when: the last one that the person saw).
  - Claude: publish it as an Artifact. After each change publish the same Artifact again, never a new one: the page that a person has open shows the new drawing by itself. It begins private; leave it to the person whom to show it.
  - Codex: write the file and say its path, so that it opens in the preview of the app.
  - Keep the name of the file and the ids, or everything looks as if it were new.
- `meguri document plan.megu -o docs/design.md` writes a document of the drawing: a design, or with `--kind decisions` what was decided and why, or with `--kind screens` the screens and where they lead. `--lang ja` or `zh` is its language. `.mdx` works too.
  - Then write what the drawing does not know: put your words in the place of each `<!-- ✎ … -->`, in a few sentences, and only what you know from the code or the person. Leave the comment where you know nothing.
  - Never write between `<!-- meguri:… -->` and `<!-- /meguri -->`: change the drawing, and run the same command again. All other words stay. Do this in each commit that changes the drawing.
  - For a document of another form, write it yourself with empty marks, such as `<!-- meguri:page order -->` and `<!-- /meguri -->` on two lines, and run the command on it: they are filled. `meguri document plan.megu` alone lists all that can stand there.
- `meguri folder docs -o site` makes small pages of all drawings in a folder, for those who only look and for CI to publish. Publish it only where the person said, since others can open it.
- `meguri link plan.megu` prints a link that opens a copy in the app. The whole drawing is in the link. Nothing is sent to a server.
- A person who changed that copy gives back a link: `meguri take '<link>' -o plan.megu`, then `meguri changes plan.megu` says what they did.
- People can write on the drawing: `meguri comments plan.megu` lists what is open, and `meguri answer plan.megu <comment> "what you did" --done --by Claude` settles it. Put your own name there.
- `meguri decisions plan.megu` lists what was decided on the drawing and why, with the objections. Read it before you change what is drawn, and do not undo a decision by yourself. When a choice is not plain from the drawing, leave one: `meguri comment plan.megu <id> "A queue, because orders come in bursts." --as decision --by Claude`, and `--as objection` with `meguri answer` for what speaks against it. A sentence or two each, and only for choices that somebody will ask about. Leave out `--done`: the person settles it. The page of `meguri page` lists the decisions with their reasons, and the comments that are open.
- A person may paste lines such as `- rectangle "Send" id=send` into the chat: that is the thing with this `id` in the file. For `.mmd`, `.sql` and `.ts` it says `key=users/id`, the name in the text.
- A person may have the file open in the app, in the same folder: what you write shows up there by itself, and what they have not saved yet stays. So write only what you changed, and read the file again before you change it.

## The documents of a project

For a project that goes step by step (要件定義, 基本設計, 詳細設計, 製造, テスト, 移行), `meguri project new docs/shop "Shop"` writes a folder of Markdown and CSV files to fill in; what is there already stays. `プロジェクト.md` says which numbers and words are used. Each requirement (`REQ-001`), design (`BD-001`, `DD-001`), test (`UT-`, `IT-`, `ST-`, `AT-`), task (`WBS-`), review finding (`RV-`) and issue (`IS-`) has a number: a row in a table, or a heading `## BD-001 注文画面` with a line `元: REQ-001, REQ-002` below it.

- `meguri project docs/shop` says how far it is, and names each gap with its file and line: a requirement without a design or a test, a failed test without an issue, a task that is late. Run it after each change, and put right what you caused.
- The drawings of the basic design are the pages of `02_基本設計/設計の図.megu`. Keep the ids of its pages, and after a change run `meguri document 02_基本設計/設計の図.megu -o 02_基本設計/基本設計書.md --lang ja` in the folder.
- Change only the rows you mean to. Never give a number to something else, and do not delete a requirement: set its `状態` to `取り下げ`.
- Do not write `OK` for a test that you did not run, and do not tick a point in `工程の完了判定.md`: people decide that.
- `meguri project schedule docs/shop -o plan.mmd` makes a Gantt chart of the tasks. It is a copy: the days are changed in `WBS.csv`.
