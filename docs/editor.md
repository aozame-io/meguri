# Diagram editor

`meguri` is an editor for diagrams in the look of Najimu: shapes that are joined by lines, on one page
or several. It has a form of its own for files, and opens and saves `.drawio` files as well. It is a package of its
own, so an app without diagrams carries none of it.

> `meguri` is not on npm yet. Until its first version it is in this repository, in `packages/meguri`.

```sh
bun add meguri@alpha @najimu/ui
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

The catalog shows the editor with a small flow, empty, and to look at only, among others: `mise run dev:catalog` opens it.

## Opening and saving

`readDiagram` reads a file and `writeDiagram` writes one. In between, the drawing is a value that never changes: an
edit makes a new one, and `onChange` passes it on, once for each step that can be undone and not while something is
dragged.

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

With `onSave`, Ctrl+S (⌘S) on the drawing and “Save” in the File menu call it. The same menu opens a file from the
device; with `onOpen`, the app opens one in a way of its own instead. `fileItems` adds items of the app, such as “New”. With
`barStart` and `barEnd`, the name of the drawing and the buttons of the app stand in the bar of the editor, so that one bar is enough.

`readDiagram` takes the text of a file or the file itself (a `Blob`): one of our own, a `.drawio` file, also with
compressed pages, a page alone (`<mxGraphModel>`), an SVG, PNG or HTML file that carries its drawing, a
[file of Visio](#files-of-visio), [of PowerPoint](#files-of-powerpoint), [of Gliffy or Lucidchart](#files-of-gliffy-and-lucidchart), and [of Mermaid or PlantUML](#files-of-mermaid). For anything else it throws a `DiagramError`. Its `isNewer` is true when the file was made by a later version of the editor: such a file
is refused as a whole, so that saving it here takes nothing out of it.

## Two forms of files

A drawing is saved in the form it came in. One that began in this editor is saved in our own form, `.megu`, and one
that was opened from a `.drawio` file stays one, so that the others who have the file can go on with it.

|                      | `.megu`                                                           | `.drawio`                                |
| -------------------- | ----------------------------------------------------------------- | ---------------------------------------- |
| What it is           | JSON, with one line for each shape and line                       | The XML of diagrams.net                  |
| Good for             | Drawings beside code: a review shows which shape was changed      | Exchange with diagrams.net and its users |
| What it knows        | Everything this editor can do, also what `.drawio` has no way for | What diagrams.net can do                 |
| Who else can open it | Only this editor so far                                           | Many programs                            |

`formatOf` says which form a drawing is in (`'json'`, `'drawio'` or `'flow'`), and `writeDiagram` takes one as its second
argument: `writeDiagram(diagram, 'drawio')`. `DIAGRAM_FILES` has the end of the name and the type of the files in each
form, and `OPENED_FILES` all that `readDiagram` can open, as `showOpenFilePicker` takes it. “Download as a file” in the File menu has both.

A drawing that goes from one form to the other and back is the same drawing, with the same shapes, lines, layers,
pages and looks. What came from a `.drawio` file and is not known here goes along into the `.megu` file, and is there
again when the drawing is saved as `.drawio`. Only elements that do not belong to a page or a shape are left behind.

Looks of a `.drawio` file that the panel has no field for are drawn all the same, such as `fillOpacity` and the small picture of a `label`; “Edit the look as text…” changes
them. In texts with HTML, the letters keep their sizes, fonts and colors, `<hr>` is a rule, and the cells of a table stand
beside each other, with the lines around them, their sides and their line breaks. While you type, a rule is a line with nothing but `⸻` in it.

A cell of a table in a text can have a color behind it and be as wide or as high as several (`colspan`,
`rowspan`). Pictures from other servers are not loaded.

## Files of Visio

“Open” and `readDiagram` also take the files of Microsoft Visio (`.vsdx`, `.vsdm`, `.vstx`). The drawing becomes one of our
own form and is saved as `.megu`, or downloaded as `.drawio`; the file of Visio stays as it is. Nothing is written in the
form of Visio.

- Pages, groups, shapes with their colors, gradients and text, and the colors of the theme are taken over. Shapes of a
  form that this editor does not have are drawn as they are in Visio, and can be moved, resized and colored like others.
- Connectors stay fastened to their shapes. One whose way cannot be laid here in the same way goes straight from point to
  point, so that the page looks as it did.
- The data of a shape becomes its [data](#links-and-data), and its link a link. In names, spaces and signs become `_`. What a background page shows lies on a
  locked layer of each page that has it.
- Pictures are taken over when a browser can show them. For others, such as EMF, there is a dashed frame.
- Formulas, macros, comments and what a layer is called are not read. What is on hidden layers is there, and hidden.
  Hatched fillings become one color.
- The older `.vsd` files cannot be opened. Save them as `.vsdx` in Visio first. The error of `readDiagram` has `isTooOld` then.
- The shapes of a stencil (`.vssx`) are opened below the list of shapes, as [shapes of your own](#shapes-of-your-own).

## Files of Gliffy and Lucidchart

“Open” and `readDiagram` take these too. As with Visio, they are only read, and the drawing is one of our own form.

- **Gliffy** (`.gliffy`): pages, layers, groups, shapes with their colors and texts, lines with what they are fastened to,
  and the pictures in the file. A shape of a form that is not known here becomes a rectangle in its place. Some heads of
  lines may look different.
- **Lucidchart**: the best way is to export the document for Visio there, and to open that. The table that “Export” gives as
  “CSV of shape data” (`.csv`) is read too, with its pages, texts, containers and lines. It does not say where things
  stand or what color they have, so everything is laid out here.

## Files of PowerPoint

“Open” and `readDiagram` also take the files of Microsoft PowerPoint (`.pptx`, `.pptm`, `.ppsx`, `.potx`). Each slide becomes a
[slide](#slides) here. The drawing is saved as `.megu`, or [downloaded as `.pptx`](#files-for-powerpoint) again; the first file stays as it is.

- Shapes, texts, lists, pictures, groups, tables, charts, links and speaker notes can be changed like all others. Connectors stay
  fastened to their shapes.
- The colors and fonts become the theme of the drawing, so another theme changes all slides.
- What lies on the layout and the slide master is on a locked layer of each slide that has it. The layouts themselves are not taken over.
- Things come up with the same presses, in one of the three ways that there are here. What moves, blinks or goes away, and how one
  slide follows another, is not read.
- SmartArt comes as shapes. A chart of a kind that is not known here, a video, a formula or a picture that a browser cannot show leaves a dashed frame or is missing.
- A text can break at another word when the computer does not have its font.
- The older `.ppt` files and those with a password cannot be opened. Save them as `.pptx`, without a password, in PowerPoint first. `isTooOld` is true then too.

## Files of Mermaid

“Open” and `readDiagram` take the files of [Mermaid](https://mermaid.js.org) (`.mmd`, `.mermaid`) with one of the diagrams that can be
[made from a text](#from-a-text). The drawing keeps the text, so either can be changed. The editor saves it as `.megu`, and the
[app](./app.md#files-of-sql-and-mermaid) can also write the changes back into the file. A Mermaid text that is pasted on the page becomes a diagram in the same way, and SQL with `CREATE TABLE` becomes tables.

Files of PlantUML (`.puml`, `.plantuml`, `.pu`) are opened like this too. Each diagram in one, from its `@start…` to its `@end…`, becomes a page.

Files of SQL (`.sql`) with a `CREATE TABLE` become the [tables of a database](#from-a-text), and keep their SQL in the same way.

A schema of [Drizzle](https://orm.drizzle.team) (`.ts`) becomes [the same tables](#from-a-text). The drawing keeps its text too, and what you change in the drawing goes back into it:

- Only the places that say what you changed are written. Comments, `check`, `$defaultFn`, `$type`, types and other code stay as they are.
- A new name for a table or a column is its name in the database, as in `text('title')`. The names of the program stay, so the code that uses them goes on working.
- Columns that several tables share, such as `...timestamps`, are written out in a table when you change one of them there.
- When you delete a table or a column, what the schema says of it goes too, such as its references, indexes and `relations`. Other code that uses it is left for TypeScript to point out.
- Schemas for other databases than PostgreSQL, MySQL and SQLite are only read.

In code, a drawing with one such text goes back into it, and follows it when the text was changed somewhere else:

```ts nocheck
import { readDiagram, withTold, writeTold } from 'meguri';

const diagram = await readDiagram(sql, { name: 'shop.sql' });
writeTold(diagram);
withTold(diagram, newSql);
```

`writeTold` gives the same text, with only what was changed in the drawing. With `withTold`, what is still there keeps its place and its look.
Both throw a `DiagramError` when the drawing has not one text of a kind that can be written; PlantUML is only read.

“Download Mermaid” in the File menu writes the page as a `.mmd` file:

- A page that was made of a text of Mermaid gives
  that text again, with all that was changed on the page. Comments and the order stay as they were written.
- A page with nothing but tables of a database becomes an ER diagram (`erDiagram`).
- Any other page becomes a flowchart, with its shapes, texts, lines, colors, and the boxes around them.
- Mermaid lays out the diagram itself. Places, sizes, shadows, pictures and texts beside the shapes are not in the file, and
  a form that Mermaid does not have becomes the nearest one. Keep the `.megu` file for these.

In code, `writeMermaid(diagram, { page: 0 })` gives the text of a page. It throws a `DiagramError` when nothing on the page can
be told in Mermaid.

## Files of Markdown

“Open” and `readDiagram` also take a text of Markdown (`.md`, `.markdown`). Each code block of `mermaid` in it that can be drawn
becomes a page, called as the heading above it. The file stays a file of Markdown when it is saved:

- Only the diagrams that say something else now are written anew, in the block that they came from. Not a letter of the rest
  changes: words, spaces, line ends and other code blocks.
- Places, sizes and shadows have no words in Mermaid, so they are not saved. To keep them, save the drawing as `.megu`.
- A shape that stands apart from the diagram is not saved either. Only a flowchart takes it in.
- A page that you add comes at the end of the file as a new diagram. When you delete a page, its diagram goes.
- A diagram with a line that cannot be read gets no page. It stays in the file as it is, and the line is told below it. Mend it there, and it becomes a page. In code, `diagram.markdown.unread` lists them.
- The file has to be in UTF-8. Any other is not opened, because it could not be written back.

The file is shown as it is read, diagrams included. “Text” and “Diagram” in the bar change between that and the drawing.

- Press a paragraph, a heading, a list, a table or a code block to write in it, right there and in Markdown. Escape or a press beside
  it ends that.
- Enter begins a new paragraph, or the next item of a list. Shift+Enter begins a new line. Tab moves an item of a list in, Shift+Tab
  out. Backspace at the beginning joins a block to the one before it, and ↑ and ↓ go on in the next one.
- Press a box of a list to tick it.
- The bar has bold (Ctrl+B or ⌘B), italic (Ctrl+I), code (Ctrl+E), links (Ctrl+K), the kind of a paragraph, and what can be added: a
  table, a code block, a line, a diagram.
- “Edit the diagram” below a diagram opens its page.
- Pictures of the file are shown as their names only, and HTML as its text. Nothing in a file is run.

“Write a document (Markdown)” on an empty drawing begins a new text.

A file of MDX (`.mdx`) opens and is saved in the same way. `import` and `export`, the tags of components and `{…}` are shown as they
are written, with the Markdown between two tags as it is read. Press one to change it. They are never run, so what a component
draws is not shown.

“Edit the whole document” in the File menu opens the whole text of the file with the text as it is read beside it.

`readDiagram(text, { name: 'plan.md' })` reads a text as Markdown because of its name. Without a name it is known by the diagrams in
it. `writeDiagram(diagram)` gives the whole file again.

## Tables and files of CSV

“Open” and `readDiagram` also take a table as text (`.csv`, `.tsv`), and “Make a table” on an empty page begins a new one. The
table takes the place of the drawing, and is written in as in a spreadsheet:

- Type, and Enter goes down, Tab to the right. The arrows go from cell to cell, with Ctrl (⌘) to the end of what is filled, and with
  Shift they choose several. F2 or a double click changes what is there, Escape leaves it as it was.
- Ctrl+C and Ctrl+V take cells to and from Excel and Google Sheets. Ctrl+D copies the first of the chosen rows down.
- Pull the small square at the corner of what is chosen, down or to the right, to go on with it. Numbers, days, weekdays and names
  such as `WBS-009` count on, sums move along, and all else is repeated. One number alone stays the same: choose two for a step. A
  double click on the square goes as far down as the column beside it.
- A text that begins with `=` is a sum: `=B2*C2`, `=SUM(B2:B9)`. While you write one, press a cell to put its name in. A copy moves
  the names along, and `$` before a letter or a number holds it. There are `SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `COUNTA`,
  `MEDIAN`, `PRODUCT`, `SUMIF`, `COUNTIF`, `AVERAGEIF`, `ROUND`, `ROUNDUP`, `ROUNDDOWN`, `INT`, `ABS`, `MOD`, `IF`, `IFERROR`, `AND`,
  `OR`, `NOT`, `CONCATENATE` and `LEN`. In a condition, `*` stands for any letters and `?` for one: `=COUNTIF(A2:A9, "tea*")`. “Add a sum” in the bar writes the most common ones.
- The bar also adds and deletes rows and columns, puts the rows in order by the column that you are in, and filters them. The row of
  names at the top and the sums at the bottom stay where they are. In a filter, `>10` and `=done` work too.
- “Number format” shows numbers as money, as percents or in groups of three digits, with as many decimals as you like. Sums too. The
  number itself stays as it is. “Color and borders of cells” is beside it.
- “Make a chart” puts a [chart](#charts) of what is chosen, or of the whole table, on a page beside it. It follows the table.

The table is a page like others, so a `.megu` or `.drawio` file can have tables and drawings. A `.csv` file stays one when it is saved:

- Rows that you did not change stay as they were, to the letter: their quotation marks, spaces and line ends.
- It holds the texts of one table only. Number formats, colors, borders, charts, other pages and the widths of columns are not in it. Save as `.megu` to keep them.
- UTF-8 and Shift_JIS are read. A file in Shift_JIS is saved in UTF-8.
- A text that Excel would run as a command when it opens the file, such as `=HYPERLINK(…)`, gets a `'` before it if you typed or
  pasted it. The sums above stay as they are.
- A table has at most 500,000 rows and 2,000,000 cells.

“Open” and `readDiagram` also take a workbook of Excel (`.xlsx`, `.xlsm`). Each sheet becomes a table, with its texts, numbers and dates, its number formats, colors and borders, its sums
and the widths of its columns. It is only read: the file stays as it is, and the drawing is saved as a file of its own. A sum that is not known here keeps its last
result as a plain value. Colored and bold letters, conditional formatting, merged cells, pictures, charts and hidden sheets are left out, and the app says so (`unread` of the diagram). Files with a password and
old ones (`.xls`) cannot be opened.

Merged cells and saving as `.xlsx` are not there.

## Documents of a drawing

“Make a document of the drawing…” in the File menu writes a text of Markdown or MDX, and shows how it reads. There are three:

- **Design**: each page as a picture, with the tables of a database, the list of its screens, or what leads where. Then what was
  [decided in the comments](#comments), and what is still open.
- **Decisions and their reasons** (ADR): one part for each, with the reason, the objections and what else was said.
- **Screens and where they lead**: the list of the screens, and for each what is pressed, when that holds, and what comes next.

With pictures in it, the download is a `.zip` that has them in a folder beside the text. A grey line in the document says what a person should write there; a press on it
in the app begins to write, and it is not seen on GitHub.

Write into the document wherever you like. When the drawing has changed, open the window again and press “Renew one made before…”:
only what was made of the drawing is made anew, and your words stay as they are. What was made stands between two marks:

```md
<!-- meguri:page order 3f2a91bc -->

## Order

![Order](design-pictures/order.svg)

<!-- /meguri -->

Your own words.
```

In the [app](./app.md), with a folder open, the document is saved into it, beside the drawing. The next time the window finds it there by itself, also when it has
another name or place by then: its first line has the way to the drawing. Only when the drawing itself was moved or renamed, choose the document once more. An app of your own does this with `documentFolder`.

- Where somebody changed the text between two marks, it stays, and the window says which part is not as in the drawing.
- When a page is gone but somebody wrote about it, its heading stays with a line that says so.
- A part that you take out does not come back.
- In a text of your own, a mark without the number, such as `<!-- meguri:page order -->` with `<!-- /meguri -->` below it, is filled
  in the same way. An AI does the same with [`meguri document`](./ai.md).

## Screen flows

A `*.flow.json` file lists the screens of an app and the moves between them, in the form of
[Story Flow](https://github.com/zigbang/storybook-addon-story-flow). `readDiagram` opens it as a drawing: a
shape for each screen, a diamond for each branch and a line for each move. It is saved as `*.flow.json` again, and
other programs still find the screens, the branches and the moves in it. What the form has no place for, such as where
a screen lies, its colors or notes beside it, is kept under `x-meguri`, which the others skip. A file that was opened
and not changed is saved as it was.

A rectangle that is added becomes a screen, a diamond a branch, and a line between two of them a move.

The data `screen` of a shape has the name of its story. With `screens`, the editor shows the story itself in the shape:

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

The name comes from the file, so look it up in a list of your own and do not take it as an address.

With `screenList`, the format panel has a field to choose the screen of a shape: `[{ name, title, group }]`, where `name`
is what `screens` is asked for.

To begin a prototype, put “Prototype of an app” from the [templates](#templates) on a page and press “Try”: it is a small shop to
go through. For screens of your own, take “Phone screen” from the list of shapes twice, put a button on the first one, and
choose the second one from “A press leads to” in the format panel. That draws the line, which can be drawn by hand as well.

### From names to a flow

A flow can begin with only the names of the screens:

1. Take “Screen” from the list of shapes and type its name. Enter ends the name.
2. Press Tab. The next screen stands to the right and is joined already, so type its name. Alt+Shift+Enter puts another one beside it from
   the same screen, for a second way.
3. Choose a line and write “What is done” and “Only when” in the format panel, such as “Press Sign in” and “wrong password”. Both are the
   text of the line, `Press Sign in [wrong password]`, and can be typed there as well.

“Try the screens” goes through the same drawing: a line leads on by itself, and nothing is joined twice. Where several lines begin at one
place, a press asks which way to go. Put shapes, pictures or a real screen on a screen whenever you like. Its name then goes above it.

With nothing chosen, “Check the ways through” in the format panel lists the screens that no line leads to, and the ones that nothing leads on
from. The [template](#templates) “Screen flow” has the way from signing in to an order.

### Drawing a screen

Press F, or the button for a frame in the bar, and choose a size such as “iPhone 16e / 14” in the format panel, or drag
from corner to corner. What the frame was drawn around lies in it from then on. In a screen the editor works as a design tool does:

- What you draw with R, O and F has no line there, and a text begins where you press.
- The letters take a tool while something is chosen too. To write on a shape, press Enter or press it twice.
- A drag that begins on an empty place of the screen chooses what it goes around. To move the screen, drag its name, or choose it first.
- Shift+A puts the chosen things in a frame that is not seen itself. A single frame with things in it gets auto layout itself, and
  nothing in it moves.

These go by “Cut off what reaches beyond it”: a container without that works as in a flow chart.

“Try the screens” in the bar fills the window and shows them one at a time, from the chosen one or the first, and goes on as the lines say.
To make a button on a screen lead on, put a rectangle over it and draw the line from there; without a text it is not
seen while you try the screens. Press beside the buttons, and for a moment you see where they are. The other moves are buttons below the screen. A page of your own has the button too, as
soon as there is a screen from the list of shapes, or a line that leads from one frame to another.

With nothing chosen, it begins with the first screen that no line leads to. For another one, choose that and switch on “One to
begin with” under “While you try the screens”. With several of them, the window has a list to begin with each. “Seen on”
shows the screens in the outline of a phone, a tablet or a computer.

Choose a line, and “While you try the screens” in the format panel says how the next screen comes:

| Choice                                 | What you see                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| Is there at once                       | The next screen, without a motion                                               |
| Fades in                               | One goes as the other comes                                                     |
| What is on both moves to its new place | A card grows into a page, a mark slides to the next tab. The rest fades         |
| Pushes the last one away               | Both move, from the side that you choose                                        |
| Slides over the last one               | Only the next one moves                                                         |
| Lies on the last one                   | The last one stays behind it, darker: for a dialog, a menu or a sheet at a side |
| Takes the place of what lies on top    | One dialog goes and the next one stands there, on the same screen               |

With “What is on both moves to its new place”, two things are the same when they have the same name, the same text, or come from
the same [component](#components); of several, the first goes with the first. So copy a screen, move, enlarge or color what is on
the copy, and draw a line to it. Places, sizes, turns, colors and the size of a text go bit by bit, and other forms and texts fade
into each other. Real screens fade as a whole.

A line between two things on the same screen is no move, unless you choose “Scrolls to it”: then the frame around its end
scrolls until that is in sight.

A line that you draw from a screen to a dialog, or to another frame that is much lower than the screen, lies on the last one from
the start.

What lies on a screen goes away with a press beside it, with “Back”, or with a line that leads to the screen behind it.
With “Stays when you press beside it”, a press there does nothing. It stands in the middle, at a side, in a corner, or right
under what was pressed, as a menu does. The color on the screen behind it can be another one, or none.

You choose how long the motion takes and how its speed goes, and “Back” shows it the other way around. Beside the speeds and
springs that are ready, “Your own curve” takes the two points of a `cubic-bezier()` of CSS, and “Your own spring” how much it
bounces. A small picture shows the way over the time. The keys of a motion have the same choice. For readers who asked their system for
less motion, the screens change at once.

Not everything has to begin with a press. “Begins” in the same part of the panel has these too:

| Choice                                                        | What happens                                                                                                                      |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| As long as the pointer is over it, as long as it is held down | The next screen goes when the pointer does: for a menu or a hint                                                                  |
| When the pointer comes over it, when the pointer leaves it    | The next screen stays                                                                                                             |
| When it is pressed down, when it is let go                    | One half of a press                                                                                                               |
| When it is dragged                                            | It is pulled a little way, in any direction                                                                                       |
| With a key                                                    | Press the key in the field, also with Ctrl, Alt or Shift, or a button of a game controller. It works while no field has the focus |
| After a while                                                 | The screen goes on by itself                                                                                                      |
| When the video comes to a time, when the video ends           | For a video, and for a line that begins at one                                                                                    |

What begins with a key or after a while is a button below the screen too. A finger is over nothing before it presses, so a
tap does what the pointer would. With the Tab key and Enter, every place on a screen can be pressed.

A shape on a screen, or the screen itself, can go back without a line: choose it, press the plus sign beside “While you try the
screens”, and it “Goes back to the last screen”. With “After a while”, a word of thanks goes by itself. “Controls a video” plays or pauses a video on the screen, turns its sound on or off, goes to a time in it, or skips on or back. A press on a shape with a link opens that link in a new tab,
unless a line begins there with a press.

### Screens that remember

A cart that counts, a box that is ticked, a button that leads elsewhere once you agreed: the [styles](#styles) are the memory of
the screens while you try them. The same plus sign gives a shape, or a screen, something to do with them:

| Choice                      | What it is for                                                           |
| --------------------------- | ------------------------------------------------------------------------ |
| Gives a style a value       | Other words, another color or number, or something that is shown at last |
| Adds to a number (a length) | One more in the cart, or one less. It stops at 0                         |
| Shows or hides, in turn     | A check mark, a menu, a part that folds out                              |
| Changes the mode            | The whole app in the evening, or in another language                     |

A shape can do several things, one after the other, and then go on where its line leads. To show a number, choose the length under
“Words” in the “Styles” of a shape: its text is the number then.

“Only if” compares a style with a value, on a line as well as for what a shape does. Draw two lines from one button, one of them
“Only if” the cart is 0: it goes there as long as the cart is empty, and where the other one leads after that. Of several lines, the first one whose
condition holds is taken, before those without a condition. A place where nothing would happen is no button.
In a drawing without styles the panel says how to add a value, in the place of “Only if”.

“Works out a value” gives a style the worth of a sum that you write with the names of the styles: `(price + 5) * count`, or `"Hello, " + name` for a text.
“A condition you write”, at the end of the list of “Only if”, takes a whole condition: `count > 3 and not agreed`. The signs are `+ - * / ( )`, `= != < <= > >=`, and
`and`, `or`, `not`. A name with a space or a sign in it can stand in braces: `{count of all}`. Below the field you see what it is worth now.

“Start again” gives all styles their first values again. The drawing itself does not change while you try it.

Where the file has `scenarios`, a list in that window keeps to one of them: only its screens and moves are there. In the
drawing, the data `scenarios` of a shape or a line has their ids, with commas between them. A line without it goes with
the screens at its ends. The prop `scenario` takes one of these ids and draws faintly what the scenario does not pass.

While there is no screen for a shape, its data `noStoryReason` can say why, such as “Planned for May”. The shape shows
that text.

## In a Soroe catalog

The addon `@meguri-dev/soroe-addon` gives each `*.flow.json` file of a Soroe catalog a page with this editor, where the
shapes show the real stories:

```ts nocheck
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

In `soroe dev`, “Save” writes the changes and the comments into the file. A built catalog has no server to save with, so
the page is only looked at there. The files are looked for in `src/`; the option `flowGlob` names another place.

Above the drawing is a list of the scenarios in the file. Below it all screens and moves are written as a list, with
links to the stories. Where a screen has several stories, a built catalog lets you choose there which one is shown.

The components of the catalog are listed under “Assets”, beside the shapes. Press one to put it on the page, and change its props in the
panel: that is for this one place in the drawing, and the stories stay as they are. Here every text is shown, in any
language. A screen that stops in the middle of a play function has no props to change.

The docs page of a component whose stories have play functions ends with a diagram, too. The addon plays the stories, and
each new look of the page becomes a screen, with lines that say what was typed and pressed. It can be changed, tried and
commented on like any flow. “Save” writes it beside the stories, as `Form.plays.json` for `Form.stories.tsx`. The diagram
is made anew each time the page is opened: places, names, comments and what you added stay, and what you deleted does not
come back. A built catalog has the saved diagrams, from all folders of the project; the option `playsGlob` names a place outside of it.

The screens are 390 wide and as high as the stories need. `parameters` of a component, or of `preview.ts` for all, set
another size or leave the diagram out:

```ts nocheck
parameters: { flow: { screen: { width: 1280, height: 800 } } } // or { flow: { disable: true } }
```

## Templates

“Insert a template” in the File menu has eighteen drawings to begin with: the screens of an app to try, flows, the parts and steps of software, and
ideas and plans, such as a mind map, a board of tasks and a timeline. The one you press goes on the page below what is
there already, in the language of the editor, and is made of ordinary shapes and lines. With the [logos of AWS](#the-logos-of-aws), the
common architectures are there too.

A page with nothing on it shows a button for this too, until the first shape is there. “Find a shape” finds them by their name as well: “organization” or “mind map”.

## From a text

“Insert from text”, under “Text and XML” in the File menu, makes shapes and lines of a text, and puts them below what is on the page. They are
like any others from then on: they can be moved, written on and joined. The text can be

- a diagram of [Mermaid](https://mermaid.js.org): a flowchart, a state diagram, a class diagram, an entity
  relationship diagram, a sequence diagram, a mind map, a Gantt chart, a C4 diagram and [all its other kinds](#kinds-of-mermaid)
- a diagram of [PlantUML](https://plantuml.com), from `@startuml` to `@enduml`: a sequence, class, object, entity, use case,
  component, deployment, state or activity diagram. Swimlanes of an activity diagram stand side by side.
  The C4 model (`Person`, `Container`, `Rel` …) and the first kind of activity diagram (`(*) --> "Step"`) are read as well.
  Mind maps (`@startmindmap`), work breakdowns (`@startwbs`), Gantt charts (`@startgantt`) and data (`@startjson`,
  `@startyaml`) are read too
- `CREATE TABLE` of SQL, with the foreign keys and the comments that come after it, as in a dump of PostgreSQL or MySQL. Each table
  becomes a [table of a database](#tables-of-a-database) with its columns, and each foreign key a line between two of them
- a [design for DynamoDB](#designs-for-dynamodb), or the JSON of its tables from AWS
- a [design for MongoDB](#designs-for-mongodb), or the JSON of its collections
- a schema of [Drizzle](https://orm.drizzle.team) for PostgreSQL, MySQL or SQLite, in TypeScript. It becomes tables in the same
  way, with `/** … */` as their descriptions. The code is only read, never run, so a value that only the program knows stays out. Paste
  the files of a schema one after the other when it has several. Where nothing says `references`, the lines come from its `relations`
- a table with commas (CSV), or rows that are copied from a spreadsheet. Each row becomes a shape with what its `name`
  column says, or its first one
- a plain list. What is indented comes from the line above it, and `a -> b` or `a -> says -> b` joins two

Lines with a `#` before the table say more, in the words that diagrams.net has for them. `%name%` stands for what a row
has in that column:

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

| Word                                                         | What it says                                                                                                                                                |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`, `style`                                             | The text of a shape, and its look as in a `.drawio` file                                                                                                    |
| `stylename`, `styles`, `unknownstyle`, `labelname`, `labels` | A look or a text by what a column says                                                                                                                      |
| `connect`                                                    | A line to each row that is named in the `from` column, looked up in the `to` column. `label`, `fromlabel`, `tolabel`, `style` and `invert` are optional     |
| `parent`, `parentstyle`, `identity`                          | The column that names the row it lies in, and the look of that one                                                                                          |
| `width`, `height`, `padding`                                 | A number, `auto`, or `@` and the name of a column                                                                                                           |
| `layout`                                                     | `auto`, `verticalflow`, `horizontalflow`, `verticaltree`, `horizontaltree`, `orgchart`, `organic`, `circle`, or `none` with the columns of `left` and `top` |
| `levelspacing`                                               | The least space between two rows of a flow                                                                                                                  |
| `ignore`, `link`                                             | Columns that are not kept with the shape, and the one with its address                                                                                      |

`list`, `container`, `nodespacing` and `edgespacing` do nothing. A picture with an address of another server is not
loaded.

What is written wrong is not guessed at: the window says which line it could not read. Names of forms that the editor
does not know are left out. So are links, icons, pictures and the theme of a Mermaid diagram, and `skinparam`,
titles, legends and `!include` of PlantUML. Everything is laid out here: `-left->` and the like say only whether something
comes before or after.

All that a text makes lies in one group, which keeps the text. “Edit as text”, in the bar and in the File menu, shows it beside the
drawing, for the group that is chosen or the only one on the page. The drawing follows what you type there:

- Only what the text says differently is changed. Links, places and other things that were changed by hand stay.
- Shapes stay where they were moved to, and new ones come beside those that they are joined to. As long as nothing was
  moved, and where the text turns the way that all goes, everything is laid out again.
- What the text no longer names is taken away, with the lines that end there.
- A table or a column of SQL that gets another name stays the same one, with its place, its colors and its lines.
- SQL that breaks off, such as a bracket or a quotation mark that nothing closes, changes nothing in the drawing. The
  panel says at which line, and the drawing follows once the statement is whole.

The diagrams of Mermaid go both ways: the text also follows what is changed on the page. Texts,
forms, colors, lines, shapes that are added or deleted and the boxes around them are told, and so is a shape that was put on
the diagram or joined to it with a line. Only the statements that say something else now are written anew. Comments, the
order and everything that the editor does not know stay as they were written. What Mermaid has no words for, such as places,
sizes and shadows, stays in the drawing.

- Rows of a table and members of a class are told too, with their keys and types. A row of a database that names no type
  gets the type `any`, and signs that Mermaid does not take in a name or a type become `_`.
- The ends of a line have a meaning in a database (how many there are) and between classes (what one is to the other).
  An end that has none there becomes “exactly one”, or an open arrow.
- In a state diagram every line is an arrow. Small circles without a text are where all begins and ends.
- In a sequence diagram, the higher message comes first in the text, and the lifelines follow from left to right. A message
  that is drawn in a frame is told in that frame. Only a line between two lifelines is a message. Colors of lifelines and
  messages stay in the drawing.
- In a mind map, a shape that you join to another one comes from it in the text. Colors, a second line to the same shape and texts
  on lines stay in the drawing.
- In a Gantt chart, drag a bar or its ends to change its dates. It comes to a whole day, or to a whole minute or hour where the text
  is written in those. Tasks that wait for it (`after`) go with it. Drag it up or down to put it in another row or section.
  The arrow keys move it by a day or a row. A copy of a bar, or a new rectangle in the group of the chart, is a new task.
  Days without work (`excludes`) are gray, and are not counted. Colors stay in the drawing.
- In a C4 diagram, a box says its name, then what it is and what it is made with (`[Container: Go]`), then what it does. Change any
  of them, or drag the box or a whole boundary to another boundary. A new shape is a `System`, or a `Person` when it looks like one,
  until you write such a second line in it. Colors get an `UpdateElementStyle` or `UpdateRelStyle`; those of boundaries stay in the
  drawing.

### Kinds of Mermaid

All kinds of diagrams in the [guide of Mermaid](https://mermaid.js.org/intro/) can be read. How much of a change in the drawing comes into the text differs:

| It begins with                                                                                    | Diagram                                                             | What the text gets from the drawing                                                                                                                                 |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `flowchart`, `graph`                                                                              | Flowchart                                                           | All of it                                                                                                                                                           |
| `sequenceDiagram`, `classDiagram`, `stateDiagram`, `erDiagram`, `mindmap`, `gantt`, `C4Context` … | Sequence, class, state, entity relationship, mind map, Gantt and C4 | As in the list above                                                                                                                                                |
| `c4-beta`                                                                                         | The newer way to write C4                                           | Boxes and what they say, boundaries, lines                                                                                                                          |
| `swimlane`                                                                                        | Swimlanes                                                           | Lanes, steps, lines                                                                                                                                                 |
| `agentflow`                                                                                       | Flow of an agent                                                    | Steps, frames, lines. What `view: collapsed` hides is shown                                                                                                         |
| `usecase`                                                                                         | Use cases                                                           | Actors, use cases, systems, notes, lines. Tables of JSON only from the text                                                                                         |
| `gitGraph`                                                                                        | Git graph                                                           | Names, tags and new commits. What comes from what follows from the order in the text                                                                                |
| `architecture`, `block`, `requirementDiagram`                                                     | Architecture, blocks, requirements                                  | Boxes, words, lines. A new frame in a block diagram only from the text                                                                                              |
| `sankey`                                                                                          | Sankey                                                              | Names and new flows. How wide a flow is comes from its number in the text                                                                                           |
| `pie`, `xychart`                                                                                  | Pie and XY chart                                                    | Numbers, names and the title, in the table of the chart                                                                                                             |
| `quadrantChart`, `radar`, `wardley`                                                               | Quadrants, radar, Wardley map                                       | Names, and the numbers of a point that is dragged. Curves and axes of a radar are added in the text                                                                 |
| `timeline`, `journey`, `kanban`                                                                   | Timeline, user journey, kanban                                      | Words, and what is added, deleted or moved to another column. The score of a journey changes when its face is dragged. The small words of a card only from the text |
| `packet`, `treemap`, `treeView`, `ishikawa`                                                       | Packet, treemap, tree of files, causes and effects                  | Words, and what is deleted. The sizes in a treemap come from its numbers                                                                                            |
| `venn`, `cynefin`                                                                                 | Venn, Cynefin                                                       | Words, and the field that a card is dragged to. Circles are placed by the text                                                                                      |
| `eventmodeling`                                                                                   | Event modeling                                                      | Names, order, lanes, new frames. Arrows and data only from the text                                                                                                 |
| `railroad`, `railroad-ebnf`, `railroad-abnf`, `railroad-peg`                                      | Railroad diagram of a grammar                                       | Names and words. Rules and parts are added and deleted in the text                                                                                                  |
| `json`, `yaml`, `zenuml`, `info`                                                                  | JSON, YAML, ZenUML, the version                                     | Nothing: these are only shown. Change the text                                                                                                                      |

Colors stay in the drawing for the kinds from `c4-beta` on. Beginnings with `-beta` are read too. A text that the editor cannot read is never changed: the panel, the page of a Markdown file and the app say at which line it is not understood. The title before a diagram, `title:` between two lines of `---`, stands above it. Change its words in the drawing, or delete it, and the text follows.

### Tables of SQL and pages without a text

SQL goes both ways too. Tables, columns, types, keys, defaults, indexes, references and descriptions that you change in the
drawing are changed in the SQL, and a new name also changes in the statements that use it. The rest of the SQL stays as
you wrote it, with its comments and with statements that a drawing does not hold, such as a view. Colors, places and
sizes stay in the drawing, and so do descriptions in SQL for SQLite, which has no words for them. Where two tables get
the same name, the second one is left out of the SQL. Until the SQL can say what is on the page, its text stays as it was.

All that is typed until you leave the field is one step to go back. When a line cannot be read, its number is shown, and the
drawing stays as it was.

A page that was drawn by hand can have such a text too: “Edit as text” in the File menu, then “Make a text of this page”.
All on the page goes into one group, as a flowchart of Mermaid. An empty page has a button to begin with a text instead. A page with tables of a database also has “Make SQL of the
tables”: the tables go into one group, with SQL as PostgreSQL has it. A table that you add later comes into that SQL,
wherever it stands on the page. “Make a Mermaid ER diagram of the tables” does the same with an ER diagram, and leaves all that is no table outside.

With the other texts, changes on the page are not written into the text: what was deleted there comes back when the text is
changed. Taking the group apart ends all this, and leaves the shapes as they are. In a `*.flow.json` file there is no group,
and the text is not kept.

In code, `diagramFromText` makes a new drawing. It works on a server too, and throws a `DiagramError` with the number of
the line in `line`:

```tsx nocheck
import { diagramFromText, drawSvg } from 'meguri/react';

const diagram = diagramFromText('flowchart LR\n  A[Order] --> B{Paid?}');
const svg = drawSvg(diagram);
```

## Pictures, printing and PDF

“Export (PNG, SVG, HTML)…” in the File menu shows the picture before it is downloaded. There you choose the kind of file.
“More settings” has the rest: its size in pixels, the margin, whether something is behind it, colors for a dark page, and
whether the grid is drawn too. Pick “Transparent” for a picture that goes on a slide or a colored page.

For an SVG, “Colors for” can be “The screen of the reader”: the drawing is light on a light screen and dark on a dark one, as in a
README. Programs that do not know this show the light colors. “Copy the code” puts the SVG on the clipboard as text, to paste it into a
page or a design tool.

The kind “React” makes a component: a `.tsx` file with the picture in it, for the documents or the pages of an app. It needs no
other package than React, and takes what an `svg` takes, such as `className` and `width`. It does not know the drawing: export it
again after a change.

With “Can be opened and edited again” under “More settings”, a PNG or SVG (`.drawio.png` and `.drawio.svg`) looks like any other picture in a
README or a wiki, and carries the whole drawing, which this editor and diagrams.net open. Whoever gets such a picture gets
every page of the drawing with it.

While something is chosen, “Shows” can say that the picture has only that, with all that lies in it. A line comes along when
it is chosen too.

Besides PNG and SVG there are JPEG and WebP, with a quality to say how large the file may get; Safari cannot make WebP. Where
[lines flow](#lines-on-which-something-moves) or [shapes move](#shapes-that-move-by-themselves), a GIF shows that where no SVG can be shown, such as in a chat.
In an SVG the shapes move by themselves wherever it is shown, also in a README, unless you take the check mark at “Shapes move” away.
There is a video too, as MP4 or WebM: it is smoother than a GIF, has all colors, and goes on a slide or into a post. The list has the kinds
that your browser can make. A video lasts up to 20 seconds, and what goes round and round is shown for four seconds at least.

The kind “HTML” makes one file with all pages that opens in any browser, for those who only
look at the drawing. They move about in it, zoom, look for texts, go from page to page, and follow the links of the shapes. Lines flow
and shapes move in it. The editor is not in it, so the file is small: a drawing with a few dozen shapes has 20 to 50 KB. It follows the light or dark
theme of the reader. The drawing itself, with its comments and what is hidden in it, is only in the file with “Can be opened and edited again”. The HTML that diagrams.net exports is opened too.

[Slides](#slides) fill the window in it: the arrow keys, the space bar and a click go on to the next one, and “Full screen” leaves nothing else in sight. What comes up one by one is there from the start.

Nothing that is written in a drawing can run in the file: the browser is told to run no script but the small one that moves the drawing. Where not even
that is allowed, the pages stand below each other. Folding containers and links that do something on the page need the editor.

On a page with [screens](#screen-flows), the kind “HTML/CSS/JS” makes a page of the web of them: a ZIP with `index.html`,
`style.css`, `script.js` and the pictures. Open `index.html`, and the screens go on when you press them, without a server.
`index.html#name` begins with another screen, by its name in the file. The code is made to be read and built on: stacks are flexible boxes and grids, named
colors are variables, places to press are buttons, and each thing that happens is one line of the script.
You can try it in the window before you download it. What styles remember is `state` at the top of the script, and conditions ask it. Where several lines without a condition begin at one place, a press lists the ways to choose from. All variants that a component may become are in the page, and one of them is seen. Shapes that move from screen to screen fade over instead. A video that leads on when it is pressed plays there too, as does one with a text on it. The buttons of a game controller work as well.

“Edit as XML…”, under “Text and XML” in the File menu, shows all pages as a `.drawio` file has them, to look something up or to replace it everywhere. “Take the
changes” is one step that “Undo” takes back.

To hand over the same pictures again and again, such as the icons and banners of an app, say it at the shapes themselves.
Choose a shape and press the plus sign under “Export” in the format panel: a PNG in one to four times its size, or an SVG,
and as many of them as you need. “Download these” gives those of what is chosen, and “Download all exports” in the File menu
those of all pages. More than one file comes as a ZIP archive.

A picture has the shape with what lies in it, no margin, and nothing behind it. Its file is called like the shape in the
list of contents, with `@2x` for one in twice the size. The copies of a [component](#components) are not exported with it.
A `.drawio` file keeps the exports in a word of its own.

“Print or save as PDF…” asks for the paper, shows how the drawing lies on it, and then opens the browser's window for
printing. Choose “Save as PDF” there to get a file. Texts and lines stay sharp at any zoom.

- **As large as the drawing**: each page is on a sheet of its own size. This suits a PDF that is read on a screen.
  Firefox may take the paper of its own window instead; then choose one of the papers here.
- **As set for the page**: the sheets that the [page has itself](#paper-and-background). This comes first when a page has some.
- **One sheet for each frame**: each frame is on a sheet of its own size, without what is around it. A frame of
  A4 becomes a page of A4, and one of B4 beside it a page of B4 in the same PDF. A page without frames is printed as it is.
- **A4, Letter and others**: “Fit on one sheet” makes a large drawing smaller. “Fit the width” and “In percent” spread it
  over many sheets, which you can put together to a poster. Red lines in the preview show where a sheet ends.

`name` is the name of all these files, without the end.

### Paper and background

With nothing chosen, “Paper and background” in the format panel says on what paper the page is for: A4, Letter and others,
or a size in millimetres. The drawing then shows where each sheet ends, and there are as many sheets as it needs. Printing
takes just these sheets, in their real size. Other pictures leave the paper out.

Behind the drawing can lie a picture from a file, or another page, such as a frame with a title that many pages share. A
change to that page is seen on all of them. What lies behind cannot be chosen by a press, and it comes along in pictures and
on paper. What lies behind the other page itself is not shown.

In a `.drawio` file both are kept as the page view and the background image of diagrams.net. A picture that is only a link
is kept, but not fetched or shown. A [slide](#slides) has its own size and background, and not this part.

## What is kept in a file

What this editor does not know stays in the file. Saving a file without an edit gives the same elements and
attributes back, and an edit changes only the things it is about.

Some of it looks different here than in the program the file comes from:

- Shapes from libraries that meguri does not know are drawn as rectangles with their text. For the usual icons of cloud
  services there is a picture of our own.
- A shape that somebody made in diagrams.net (“Edit Shape”) is drawn as it is. Letters and pictures within its form are left
  out.
- Pictures are shown when they are inside the file. One that is only linked to is not fetched.
- Formulas are drawn as plain text, unless the app brings [MathJax](#formulas).

## With a mouse

| To do this                      | Do this                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------- |
| Add a shape                     | Press it in the list, or drag it to its place                                               |
| Join two shapes                 | Choose one and drag from the arrow beside it to the other                                   |
| Add a joined shape              | Press the arrow beside a shape                                                              |
| Add a joined shape of any kind  | Choose a shape, then hold Alt and press the other one in the list                           |
| Put a shape between two others  | Drag it from the list onto the line that joins them                                         |
| Write on a shape or a line      | Double-click it; Esc or a press elsewhere ends it                                           |
| Add a text                      | Double-click an empty place, or drag “Text” from the list; on a line, it is written on that |
| Choose several                  | Drag a frame around them, or hold Shift                                                     |
| Choose fewer                    | Hold Alt and Shift, and drag a frame around those that you do not want                      |
| Choose what is underneath       | Press again with Alt; each press goes one further down                                      |
| Make room between shapes        | Hold Ctrl and Shift, and drag on an empty place: what comes after it moves away             |
| Move a copy                     | Hold Alt while you drag                                                                     |
| Move along one axis             | Hold Shift while you drag                                                                   |
| Move freely                     | Hold Ctrl or ⌘ while you drag: past the grid and the guide lines                            |
| Keep the proportions of a shape | Hold Shift while you drag a corner; with Alt its middle stays                               |
| Move the view                   | The wheel, the middle button, or Space and drag                                             |
| Go on past the edge             | Hold what you drag at the edge of the view, and the drawing comes along                     |
| Go back to the drawing          | “Back to the drawing”, which is there while nothing of it is in sight                       |
| Zoom                            | Ctrl or ⌘ and the wheel, or a pinch; what is under the pointer stays there                  |
| See what can be done with it    | Press the right button, or hold a finger on it                                              |

A line that ends at a shape follows it, and finds its way around the two shapes. Let go near one of the dots
that the shape shows then, it stays fixed there. The dots are at the middles of the sides, and on a long side also halfway to
its corners. A line that you let go beside every shape ends at that point.

A shape can have connection points of its own, such as one for each line that comes to a wide box. Press the right button
where the line should end and choose “Add a connection point here”. On a point, the same menu takes it away, and “Reset the
connection points” brings back those that every shape has. They are seen while the shape is chosen. `.drawio` files keep them
as `points`.

While you drag, a shape stops where an edge or a middle of it is in line with another shape, and a guide line
shows with which. A side that you pull stops at the edges of others too, and where the shape is as wide or as high as another one. It also stops where the gaps to its neighbors are the same, and the gaps are shown. While you change its size or turn it, the size or the angle is shown below the shape.

The tools that draw (choosing, shapes, texts, lines, the pen) lie over the drawing, at the middle of its lower edge. The bar above it has the File menu, what is done with the chosen shapes, the zoom, and the panels.
The menu of a right click has what is done most often, and the rest under “More”.

Where there is little room, as on a phone, the bar has the first drawing tools too, or while something is chosen what is done with that, and the others under “More tools”, and the format panel and the comments open below the drawing. On a phone on its side, they open beside it.

The format panel shows what most drawings need: the place, the look and the text. The rest is closed under its title, such
as “Auto layout”, “More about the text”, “More about the line”, “Tags” and “Link and data”. With several shapes chosen,
so are “Make one shape” and “Arrange by the lines”, and on a phone “Position and size”. A part is open where the chosen shape has something in
it, and one that you open stays open for the next shape too. Parts that the chosen shape does not use yet are left out:
press “More settings” at the end of the panel for all of them, or find one by its name with Ctrl+K (⌘K on a Mac).

### Phones, tablets and Apple Pencil

| To do this                   | On the glass                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------- |
| Choose                       | Tap it                                                                       |
| Add something from the list  | Tap it, or hold a finger on it for a moment and drag it to its place         |
| Move something               | Drag what is chosen, or hold a finger on anything for a moment and then drag |
| Move the view, zoom          | Drag anything that is not chosen, or an empty place; two fingers zoom        |
| Write                        | Tap a shape twice, or an empty place for a new text                          |
| Choose several               | Hold a finger on an empty place for a moment, and drag a frame around them   |
| See what can be done with it | Hold a finger on it, and lift it                                             |

The list closes when something was put on the page, and opens again as it was left: with the same kinds open, at the same
place. While you drag something out of it, it makes way where it lies over the drawing.

Apple Pencil and other styluses work as a mouse does: they draw a frame on an empty place at once. While one draws, the
hand may lie on the glass. When the keyboard comes up, the drawing moves so that the text stays in sight. With a real keyboard
on a tablet all [keys](#the-keyboard) work, and an input method also takes the first letter once a key was pressed.

`saveFile(file, name)` hands a file to the reader in your own `onSave`. On an iPhone or an iPad it opens the sheet with “Save to
Files”, as an app on the Home Screen cannot download there. Call it right after a press. It gives `false` when the reader
closed the sheet.

```tsx file=src/SavedPlan.tsx
import { DiagramEditor, saveFile, writeDiagram } from 'meguri/react';

export const SavedPlan = () => (
  <DiagramEditor
    label="Plan"
    onSave={(diagram) => void saveFile(new Blob([writeDiagram(diagram, 'json')]), 'plan.megu')}
  />
);
```

### The menu of the right button

The menu has what can be done with the thing that was pressed: cut, copy and paste, delete, group, lock, what is in front,
and making an auto layout or a component of it, and choosing the frame around it. On an empty place it pastes there, and chooses all shapes or all lines.

- “Copy the look” keeps the colors, the line and the letters of a thing, and “Paste the look” gives them to whatever is
  chosen then. Between two lines, the ends and the way go along too; a line takes only the line and the letters of a shape.
- Copying and pasting from the menu needs a page with `https`, and the browser may ask first. Where it is not allowed, the
  editor says so, and the keys still work.
- “Use this look for new ones” makes the shapes that are drawn from then on look like the chosen shape, and the lines like
  the chosen line. It holds until another drawing is opened, or until “Reset the look of new ones” in the menu of an empty place.
- “Edit the look as text…” shows the look as a `.drawio` file has it, such as `fillColor=#fff2cc;`, with one key on each
  line. It is for what the panel has no field for, and for a look that you have as a text. With several things chosen, the
  field has the look of the first one, and all of them get what you change. Keys that this editor does not know stay in
  the file.
- “Copy as a picture” puts a PNG of what is chosen on the clipboard, for a chat or a document.
- “Make as large as the text” gives the chosen shapes the size that their texts need, as Ctrl+Shift+Y does. The lines of a
  text stay as they are, and its middle stays in its place. To keep it so when the text changes, choose “Fit the content” for the
  [width and the height](#auto-layout); in `.drawio` files that is `autosize`.
- With `readOnly`, the menu opens links and copies.

“Order and groups” in the bar has the look and “Flip” too.

## The pages

The pages are below the drawing. Press one to show it, and press it twice to give it another name. The menu with the three
dots duplicates the page, with everything on it but the comments, or moves it to the left or the right. With a mouse, you can
drag a page to another place. “Sort the pages by name” puts “Page 2” before “Page 10”.

With many pages, “Put in a new page group” in the same menu begins a group, and the other pages can be moved to it from there
or by dragging them beside its pages. Press the name of the group to fold it: then only the page that is shown is seen. Drag
the name to move all of its pages. Groups are saved in both forms of files. Other programs that open the `.drawio` file show
all pages without them.

## The list of shapes

The list has the shapes in fifteen kinds: general ones, screens, containers, the signs of flowcharts, those of
UML, entities and their relations, those of BPMN, the devices of a network, clouds, Kubernetes, floor plans, circuits,
value streams, arrows, and figures and signs. “More kinds” at the end holds those that few need: BPMN, Kubernetes, floor plans,
circuits, value streams, arrows, and figures and signs.
“On this page” at the top has the shapes that the page uses already, to take one more.

“Find a shape” above them looks through all kinds, also by what a shape stands for (“decision”, “database”) and by its
English name in any language. A shape that you press lands in the middle of what you see, or in the container that is chosen. Where a shape stands there, it comes beside that one. Then the next letters you type are
its text. Enter in the search adds the first shape that was found, and Alt+Enter joins it to the chosen one, so that many can be
added without the mouse. A new box gets a little wider when only a letter or two would be left in its last line. One that was
given another size keeps it.

A shape that you drag from the list onto a line comes between the two that it joins: the line becomes two, and what is
written on it stays with the first. Where the two stand too near, what comes after them makes room. With Alt, a press in the list joins the new shape with the chosen one, on the side
that the others after it stand on, or else below it. Below an icon stands its name, so there it comes on the right.

“Screens” has frames with the size of a phone, a tablet and a computer, for drawing the pages of an app, and a dialog that comes on top of them. Each new one, and
each copy of one, stands beside those that are there, with its name over it. To give it another name, double-click the name or its line in
[the list of what is on the page](#the-list-of-what-is-on-the-page). A press on the name chooses the screen. The names are only seen while you edit, and tell the
way in “Try the screens”.

A frame gets another size by name: choose it, and take one from “Size of the frame” in the format panel. There are papers from A5 to
A3, B4 and B5, postcards and business cards, phones, tablets, computers, and pictures for the web such as a square post or the
preview of a link. “Swap width and height” lays it on its side. “Paper” in “Screens” is a frame that begins as A4, and frames of
different sizes can stand on one page. What lies in a frame stays where it is, unless it [goes by a side](#when-a-container-gets-another-size).
On paper, 100 pixels are one inch, as on [the paper of a page](#paper-and-background).

A “Section” is a box with a title around screens that belong together. Choose the screens and take “Put a section around it”
from “Order and groups” or from the menu of a right click: they stay where they are. They move along with the section, and are tried as
those outside of one. When a screen in it is copied, or another one is added, the section gets larger. The sign at its corner folds it to its title.
A line that leads to a section goes back to the screen that was seen last in it, and before any was seen to its “screen to begin with”, or
else to the first one. That is how tabs work in many apps.

To make another shape of one that is on the page, choose it and press “Change the shape” in the format panel or in the menu of a right click. It keeps its
place, its size, its text, its lines, and the look that was given to it. Several can be changed at once. Containers,
tables, texts and pictures stay what they are.

A diamond grows around its middle when its text would stand over the slopes, both when a shape becomes a diamond and when
you write on one. A long text wraps between the slopes.

The arrow beside a shape adds the same shape, joined with a line. After a diamond or a terminator comes a rectangle for the
next step, with the size and the colors of the one before the diamond if there is one. Out of a lane it goes into the lane
beside it, and beside a table comes an empty one with as many rows and columns. There is no arrow where a line comes in.

A class comes with its title, a row for its fields and one for its methods. They are texts in a container, so press one
twice to write in it, and copy a row for the next field. A “List” from the containers gets longer by itself with each text that
you put into it.

An entity relationship diagram has two ways to be drawn: with a [table](#tables-of-a-database) for each entity, or with the shapes under “Entities and
relations”, where attributes stand around their entity. There, a double edge says that something is weak, an underline that
it is the key, and dashes that it is worked out from others.

For a sequence diagram, place lifelines side by side and draw the messages between their dashed stems. A message stays
at the height where you let its end go, and moves with the lifeline.

## A process in BPMN

“BPMN”, under “More kinds” in the list, has events, tasks, gateways, data and conversations. Choose one on the page, and “BPMN” in the format
panel changes what it says:

- **Event**: where it stands (start, intermediate, on the edge of a task, end) and its sign, such as a message or a
  timer. An event that sends something has a filled sign, and one that does not interrupt its task has a dashed edge.
- **Task**: who or what does it, its edge (call, transaction, event subprocess), and the marks at its foot, such as
  “Repeats” or “Has steps inside”.
- **Gateway**: exclusive, parallel, inclusive, by event, or complex.
- **Data**: input or output, and whether there are several.

Pools and lanes are under “Containers”. The editor does not check whether a process follows the rules of BPMN, and it
neither reads nor writes `.bpmn` files. In a `.drawio` file, these shapes are the ones that draw.io has.

## The devices of a network

“Network” in the list has computers, servers, routers, switches, firewalls and more. The text of a device stands under
it, and lines end at the box around its picture. The colors are those of “Look”, as for any other shape.

The pictures are our own. A file of draw.io with its network shapes shows the picture that comes closest to each, and
keeps the name it had: opened in draw.io again, it has the pictures of draw.io.

## Clouds and clusters

“Cloud” in the list has what a system in a cloud is made of: virtual machines, functions, containers, storage, queues,
gateways and more. “Kubernetes” has pods, services, volumes and the rest of a cluster. They belong to no provider, but
“Find a shape” knows the names of many services too: “s3” finds “Object storage”, below the logo of Amazon S3 where the app has that.

A `.drawio` file with icons of AWS, Azure, Google Cloud or Kubernetes shows the picture of ours for the same kind of thing, in
the color of the icon, and keeps the name: opened in draw.io again, it has its icons. Icons that have no such picture are
rectangles. In draw.io a new shape of “Cloud” is a plain box with its text, and one of “Kubernetes” has the icon of
Kubernetes.

“Floor plan” has walls, doors, windows, stairs and furniture, “Circuit” has resistors, batteries, transistors, logic gates
and more, and “Value stream” has the signs for steps, stock and how goods are moved. draw.io has shapes with the same names,
so a `.drawio` file of them shows the same kind of thing there.

The icons of Azure, Google Cloud and Kubernetes are not in meguri. If you may use the official ones, open their files as a list
of shapes of your own.

### The logos of AWS

The app has the [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) under “AWS” in the list. “Find a shape”
finds them by their names, short or long, and by what they are for: “s3”, “load balancer”, “queue”. They are loaded when you
open “AWS” or look for something.

- **Services**: a press puts the logo on the page, with its name below it. Alt and a press joins it to the chosen shape.
- **Groups**: AWS Cloud, account, Region, Availability Zone, VPC, subnets, security group, Auto Scaling group and more, in the
  colors of AWS. What you put into one moves along with it. A group goes around the shapes that are chosen, so choose the
  servers and press “Private subnet”. With nothing chosen it is empty, and goes behind what is there.
- **Common architectures**, also under “Insert a template”: a web application in two zones, containers on Fargate, an API without servers, a static website, work
  through a queue, and a data lake. They are normal shapes and lines to change as you like.

“People, devices and things” has dark icons and white ones. Each has the paper behind it that it can be seen on, also in the
dark theme.

A `.drawio` file with icons of AWS (those named `mxgraph.aws4.…`) shows these logos too, also in the corners of its groups.
The names stay in the file. An icon keeps our own picture when there is no logo for its name, and also when it has another
color, runs into another color, is turned over or is drawn as if by hand: the license allows no changed logos.

AWS gives these pictures out under the license
[CC BY-ND 2.0](https://github.com/awslabs/aws-icons-for-plantuml#license-summary). meguri has them unchanged, and its own
license does not cover them. AWS lets its customers and partners make architecture diagrams with them. meguri is not made or
endorsed by AWS.

An app gives the editor such sets with `iconSets`: icons, frames, and plans made of both. The set of AWS is in
[`packages/aws-icons`](https://github.com/aozame-io/meguri/tree/main/packages/aws-icons), which is not on npm yet. A set of
your own looks like this. With `inFiles`, the names that a part has in `.drawio` files, those files show it as well:

```tsx file=src/WithIconSet.tsx
import { DiagramEditor, type IconSet } from 'meguri/react';

const team: IconSet = {
  name: 'Our services',
  read: async () => [
    {
      kind: 'icon',
      id: 'pay',
      name: 'Payments',
      group: 'Services',
      uses: 'money',
      image: 'data:image/svg+xml;base64,…',
    },
    {
      kind: 'frame',
      id: 'zone',
      name: 'Zone',
      group: 'Frames',
      color: '#1f5fbf',
      width: 300,
      height: 200,
    },
  ],
};

export function WithIconSet() {
  return (
    <div style={{ height: '40rem' }}>
      <DiagramEditor label="Our services" iconSets={[team]} />
    </div>
  );
}
```

## Bending a line

A chosen line can be taken by the dots on it. Drag the dot on a piece of a line with right angles to move that piece
across, and the dot in the middle of a straight piece to make a corner there. A corner that you drag back to the
straight way is gone. The dot below its text moves the text along the line, or beside it.

A line between two shapes need not be chosen first: drag it where you want it to bend. Its text can be dragged the same way.

A line can have more texts than its own, such as `1` and `0..*` at its ends. Choose the line and press “At the start”, “In the
middle” or “At the end” under “Write on the line” in the format panel, or double-click the line away from its text. Such a
text goes along with the line; it can be dragged, and has a look of its own.

The format panel does the same without a mouse. “Way of the line” has the place of each corner in numbers, and
buttons that add a corner, turn the line around, and let it find its own way again.

## Drawing with the pen

“Pen” below the drawing draws a form of your own. Press to put a point, or press and drag to bend the way through it. A
press on the first point closes the form. A press on the last one, Enter or Esc ends it open. Shift keeps the next
point in one of eight directions, Ctrl or ⌘ puts it past the grid, and Ctrl+Z takes back the last one.

“Freehand” draws the way the mouse, the finger or the stylus goes, and stays for the next stroke until Esc. The line becomes a
form with few points, so it can be changed like one of the pen. When it ends near where it began, it closes, and is not
filled: a ring around something does not cover it.

While it is on and nothing is chosen, the format panel says how the hand draws. “Brush” paints a stroke with a width of its own, and a
pen that is pressed harder paints wider, by as much as “Effect of the pressure” says; the mouse and fingers always paint the same. With “Only the pen
draws”, a finger moves the drawing and two zoom it, so the hand can lie on the glass. The browser keeps all of this for the next time.

The button beside “Freehand” has the eraser, the bucket and the lasso:

- The **eraser** (Shift+E) takes away what it goes over. A line gets a gap, and a filled form gets a bite. With nothing chosen it rubs only
  on forms drawn with the pen or by hand; choose another shape to rub on that one. The format panel says how wide it is, and it stays until Esc.
- The **bucket** (Shift+B) fills the place you press, up to the lines around it. The lines may belong to several shapes, and may be open as long
  as they cross. A whole shape gets the color itself, and any other place gets a shape of its own. Choose the color in the format panel.
- The **lasso** (Q) chooses what you draw around: the shapes and lines whose middle lies inside. While the points of a form are shown,
  it chooses the points. With Shift it adds to what is chosen, and with Shift and Alt it takes away.

Double-click the form to change it, or press “Edit points” in the format panel:

- Drag a point, or one of the two handles of a round one. With Alt the other handle stays where it is.
- Drag the dot in the middle of a piece to add a point there.
- Press a point with Alt, or double-click it, to turn a corner into a round point and back.
- Press more points with Shift, pull a frame around them, or press Ctrl+A or ⌘A for all. A drag of one of them, the arrow
  keys and Delete are for all that are chosen.
- P takes the pen, and what it draws now belongs to the form. Begin at one of its points to let a line branch off there, and end at another
  to join them. Points at the same spot move together. A filled form is open then, and fills each of its lines from the end to the beginning.
- Delete takes the chosen point away. Esc or a press elsewhere ends it.
- “Cut here” in the panel opens a closed form at the chosen point, and makes two shapes of an open one. Choose several
  open ones and press “Join the ends” to make one of them, joined where they are the closest.

“Edit points” also turns a rectangle, an ellipse or another shape that is only an outline into such a form. That is the
way to begin without a mouse: Tab goes through the points, and the arrow keys move one. The panel has its place in
numbers too.

The panel makes more of a form, and of a rectangle, an ellipse or another outline too:

- **Fewer points** leaves out those without which the form looks nearly the same. It is for forms that go by points.
- **Make the line a shape** gives a filled form as wide as the line, with its ends, its corners and each of its dashes.
  A shape that is filled or has a text keeps that, and the new form lies in front of it.
- **Grow** and **Shrink** move the edge of a closed form out or in by as much as the number says. The corners become as those
  of its line: round, sharp or cut off.

A drawn form can have a color, a text and lines like any other shape. In a `.drawio` file it is a shape that
diagrams.net shows and changes in its own way. When its outline is changed there, the points are gone here, and the
new outline is shown.

## Making one shape of several

Choose two or more shapes that have an outline, and use “Make one shape” in the format panel:

- **Unite** puts them together.
- **Cut the front ones out of the back one** makes holes and bays.
- **Keep only what overlaps** leaves what lies in all of them.
- **Cut out what overlaps** leaves the rest.

The shape furthest back keeps its look, its text and its lines, and gets the lines of the others. The others are gone,
with their texts. Curves stay curves, and the points of the new shape can be moved as those of one
that was drawn with the pen, also around its holes. Pictures, texts, containers, tables and open forms cannot be used.

The new shape remembers the outlines that it was made of, so all of this can change later in the format panel, under “Made of
several shapes”:

- Press another of the four buttons to make it in that way.
- Double-click it, or press Enter or “Move the shapes in it”, to see the outlines. Drag one, or go to it with Tab and use the
  arrow keys. Delete takes it out, and Esc or a press elsewhere ends it.
- **Take apart** makes a shape of each again. They all look as the one shape did.

Once you move a point of the outline, it is one form as any other, and does not remember them.

**Cut into pieces** cuts the chosen shapes where their edges cross, and leaves each piece as a shape that looks as the one in
front there did. To build a form of areas, cut the shapes, delete the pieces that you do not need, and unite the others.

**Build by drawing over** makes shapes of the same pieces with the pointer. Draw over some of them, and they become one shape, with the look of the
shape in front where the stroke began. Press one alone to make it a shape of its own. With Alt the pieces are taken away. Press beside the shapes to end.

In a `.drawio` file the outline is part of the shape, so that other programs can draw it.

### Masks

To see a picture or some shapes only within the form of another one, put that form behind them, choose all of them, and use “Mask with the
back one” in the menu “Order and groups” or of the right button. They become a group, where the shape furthest back is not seen itself any more, but
cuts the others. Double-click in the group to move what is cut. “Remove the mask” shows all of it again.

A mask cuts by its outline, and its color and its opacity do not count. In diagrams.net nothing is cut, and the shape is seen behind the others.

### Drawing a shape again and again

“Repeat” in the format panel draws a shape many times, with all that lies in it: in rows, or around a ring. Only the first one is there, so
changing it changes them all, and pressing any of them chooses it.

- In rows, you set how many stand beside and below each other, and the room between them. With less than 0 they lie on each other. Each can
  be turned against the one before, and be larger or smaller than it.
- In a ring, you set how many there are and the radius. “Keep them upright” lets them go around without turning.
- “Make a shape of each” ends the repeat and gives you shapes that you can change one by one.

There are at most 100 in a row or a ring, and 1000 in all. When a group repeats, a shape of it lies in front of all repeats of the shapes
behind it. A `.drawio` file keeps the repeat, but diagrams.net shows only the first one.

### Turning a shape in space

“3D” in the format panel turns a shape with all that lies in it, as a card that is held aslant. It stays flat itself.

- “Tip back” turns it around the line across its middle, and “Turn sideways” around the one down its middle.
- “Nearer” brings it closer, or farther away with less than 0. It is only seen with perspective.
- “Seen from” is how far away the eye is: the nearer, the more its sides run together. With 0 there is no perspective.

Once it is turned, a small ball appears beside the shape. Dragging it rolls the shape under the pointer, and with Shift in steps of 15°.

Under “Motion” the same three can change over time, and “Turns to the front” is there for a card that turns up. “Copy as CSS” writes `perspective`, `rotateX`
and `rotateY`. The ends of lines stay where the shape lies flat, and what is in front goes by the order of the
shapes, not by how near they are. A `.drawio` file keeps it, but diagrams.net shows the shape flat.

## Lines that go around shapes

“Route” in the format panel says how a line goes: around shapes, with right angles, straight or curved, or in one of the
[other ways](#kinds-of-lines). A line around
shapes keeps 10 pixels away from the shapes that are not its own ends, or less where there is less room. It takes the way with the fewest corners, and looks
for another one as soon as a shape is moved into it. Where the shapes leave no way out, it goes across them.

New lines go around shapes. In a drawing that came from a `.drawio` file they have right angles, since diagrams.net
does not know this kind of line: there, a line around shapes is drawn with right angles, straight across what is in
between. The file keeps the choice, and here the line goes around again.

A line goes across groups and lifelines, and does not avoid what its ends lie in, or what lies in its ends.

## Kinds of lines

Under “Line” in the format panel a line gets its way, its signs and what it is made of:

- **Route** has, besides those above, right angles that go across or down first, lines “Between tables” that go straight out
  to the sides before they turn, and two isometric ways, with slopes of 30 degrees. Taken by a dot, such a line goes
  straight from point to point
- **Squarely between the shapes** lets a straight line run exactly across or down, where the two shapes lie across from each
  other
- **Line kind** is one line, two lines, a broad arrow, a tapered arrow, a pipe, a wire with stripes, a line with another color inside,
  lightning, or a line with a jolt in its middle. From the broad arrow to the lightning they have a color of their own, and those with a breadth a field for it
- **Start** and **End** are the signs, with a size for each. Most of them are there filled and hollow
- **Gap at start** and **Gap at end** keep the line away from the shape. They are under “More about the line”, as the
  sizes of the ends, the flow and the crossings are
- **Corners go along with the shapes**, also there, moves the corners of a line when one of its shapes is moved. Without it they
  stay where they were put, unless both shapes move

`.drawio` files say all of this in the words of diagrams.net, such as `edgeStyle=entityRelationEdgeStyle`, `shape=pipe` and
`sourcePerimeterSpacing`.

### Bundled lines

With two or more lines chosen, “Bundle the lines” in the format panel puts a tie where they run closest together. From then on they
run side by side through it, each in its own lane, and still join the same shapes. Drag the tie, and the lines follow. Choose the
lines again to add a second tie. The panel of a tie has the space between the lines, a button that chooses them, and “Let the
lines go”. Corners put in by hand do not count while a line is bundled. `.drawio` files say it as `ties` and `tieSpacing`.

## Where lines cross

“Crossings” in the format panel says what a line does where it crosses another: it goes straight over, or hops over it in a
bow, a gap, a peak, or a gap between two strokes. “Width of crossings” makes the place wider. Of two lines, the one in front
hops, so “Bring to front” turns that around. To let all lines of a page hop, choose them with “Select all lines” in the menu of a
right click.

A line does not hop right beside a corner or an end, and crosses lines that lie close together in one hop. Curved lines
do not hop, but others hop over them. `.drawio` files say it as `jumpStyle` and `jumpSize`.

## Lines on which something moves

“Flow” in the format panel lets dashes, dots or rings move along a line, to show which way something goes. “Flows backward”
turns the way around. The files say it as diagrams.net does, and what they say of the time, the number and the size of the
dots is kept to.

The button “Stop the flow” above the drawing holds everything still. For a person whose system asks for less motion,
nothing moves in the first place. An SVG file moves too, and follows the same setting. In a PNG file and on paper, the dots
stand still on the line.

## Shapes that move by themselves

“Motion” in the format panel lets the chosen shape come up in several ways (fade in, rise, slide, drop or grow into place), fade out,
turn around, grow and shrink, go to and fro, shake or blink. With “Draws its line”, its outline is drawn little by little. Below it you say how long that lasts, and whether it happens once, again and again, or there and back. While you
edit, everything stays where it is drawn.

“Edit the times…” opens the timeline below the drawing. It has a row for each shape that moves, and those of the chosen
shape show its keys: what its place, size, turn or opacity is, and how much of its line is drawn, at which time. In between, the shape goes from one to the next.

- Move the slider to see the drawing at a time, or press “Play the motions”.
- Type a value in “Motion” while a time is shown, and it becomes a key at that time.
- With “Record what I move”, what you drag, resize or turn on the drawing becomes a key as well. Without it, you change the
  shape itself, and its motion goes along.
- Drag a key to another time, or press the left and right arrow keys on it. Delete takes it away. “Speed” says how the
  shape goes on to the chosen key.

In “Try the screens” and when you [present the pages](#presenting-the-pages), the motions begin when their screen or page
comes. For a person whose system asks for less motion, everything stands where its motion ends. A
[GIF, a video or an SVG](#pictures-printing-and-pdf) shows the motions too, the first two up to 20 seconds of them. Other pictures and paper show the shapes
where they are drawn. “Copy CSS” writes the motion as `animation` with its `@keyframes`. The ends of a line that are on a shape go
along with it.

A line has a “Motion” as well: it fades in or out, blinks, or draws itself from its start to its end, with its arrow at the tip. “Copy CSS” and
the kind “HTML/CSS/JS” have no word for a line that draws itself, and leave that out.

## Changing the form of a shape

Many shapes have measures of their own: how long the tail of a speech bubble is, how deep the lid of a cylinder, how broad the
head of an arrow. Choose one such shape, and small diamonds stand where these measures end. Pull a diamond, and the form
follows. A rectangle with rounded corners has one for its radius. Escape takes the pull back, as long as you hold it.

“Details of the form” in the format panel has the same measures in numbers, and sets them for all chosen shapes that have them.
It also has:

- “Corners” of a polygon or a star, from 3 to 60, and their “Inner radius”: 100% is a polygon, and less makes a sharper star. The
  polygon is among “Figures and signs” in the list of shapes
- the angles of a pie, an arc and a piece of a ring, and the slope of an isometric cube
- “Gap to the lines”, which lets lines end a little before the shape
- “Glass shine”, a light over the upper half of the fill
- “Second edge inside”, for rectangles and rhombuses

`.drawio` files keep them under the names that diagrams.net uses, such as `size`, `perimeterSpacing`, `glass` and `double`.

## Corners and shadows

With “Rounded corners”, the format panel has the “Corner radius” in pixels. It stays the same when the shape gets another size, and
is never more than half of the shorter side. A radius of 999 therefore makes a pill. Shapes that say nothing of it are
rounded in proportion to their size, until you change the number. The corners of a lane go no further than its title.

With “Shadow”, choose the color, the opacity, how far the shadow lies to the right (X) and below (Y), and how soft its edge
is. “Measures and CSS” writes both as `border-radius` and `box-shadow`.

In `.drawio` files the radius is `absoluteArcSize` with `arcSize`, and the shadow is `shadowColor`, `shadowOpacity`,
`shadowOffsetX`, `shadowOffsetY` and `shadowBlur`.

## Lines and corners

“Line and corners” in the format panel holds what is less often needed for the line around a shape. It is closed until you open
it, unless something in it is set.

- The line lies on the edge, inside of it or outside of it. Outside, the shape keeps its size and the line is added around it.
- The corners of the line are round, pointed or cut off. The ends of dashes are cut off, round or square.
- With dashes, you choose their length and the gap between them, or write a row of both, such as `18 8 2 8`. Round ends with a
  length of 0 give a row of dots.
- Pointed corners are cut off when they are sharper than “Pointed from”.
- “Drawn with” draws the line with ink, a pencil, a dry brush, chalk, spray or beads.
- “Width along the line” makes it thinner or wider on its way, from one place to the next. Each place has a position and a width in percent.
  “Pull it on the drawing” shows two handles at each place: the one on the line moves the place, and the one beside it makes the line wider
  or thinner there.
- “Wavering” lets the line go a little to both sides, as from a hand that trembles.
- “Paints over the line” puts gradients, patterns and pictures over its color, as over the fill.
- A rectangle can have a width for each side. A width of 0 leaves that side without a line.
- With “Rounded corners”, a rectangle can have a radius for each corner, and corners can be made smooth, so that they start to bend
  earlier and have no visible start.

A line between shapes has “Drawn with”, “Width along the line”, “Wavering” and “Paints over the line” too, under “More about the
line”. The paints go over its arrows as well. “Pull it on the drawing” works there too, for the widths
and for gradients. A line that is a form of its own, such as a pipe or a wide arrow, has none of them.

They are drawn in images and in the CSS of a shape as well, where CSS has a word for them. In a `.drawio` file they are kept under
names of this editor, and diagrams.net shows a usual line. Shapes that look hand-drawn have the usual line only.

## Gradients and patterns

“Paints over the fill” in the format panel puts gradients and patterns over the fill of a shape. The plus sign adds one on top
of the others, up to eight.

- A gradient goes across at any angle, from the middle outwards, around the middle, or as a diamond. It has two colors or more.
  Each has a place on the way, and with less than 100 % “Seen”, what is below shows through.
- “Pull it on the drawing” shows handles for it: one at the end, which turns it or says how far it reaches, one for the middle, and
  one beside the way for each color. With Shift it turns in steps of 15 degrees. Escape or a press elsewhere puts the handles away.
- Dots, lines, a grid, checks and grain have one color, a gap and a thickness. Grain looks as if by chance, but is the same each
  time.
- A picture fills the shape, is shown as a whole, is stretched, or lies side by side. “Size of each” says how large each one is then,
  and the angle turns it.
- “Another shape” covers the shape with another one of the page, with all that lies in it. Press “Choose on the drawing” and then that shape, or
  take it from the list. You set its size, its angle, the room between, and whether every other row or column stands half a step further.
  Changing that shape changes the pattern. When it is hidden, the pattern stays. When it is deleted, the pattern stays as a picture of it.
- “Paint opacity” is for one paint as a whole.
- The eye hides a paint, which keeps all that was set. The arrow puts it over the next one.

They are for shapes with one form, also those drawn with the pen, and not for tables, lanes and pictures. A hand-drawn shape has its strokes instead.
“Measures and CSS” has them as one `background`. CSS has no other shapes as a pattern and no turned dots and checks, so these stand straight there, and it leaves out a diamond with another middle or reach. A picture is called `picture.png` there, or by another ending: put your own file in its place.

A `.drawio` file keeps them as `meguriPaints`. diagrams.net shows only the fill below them. In the values of a drawing, they are the `paints` of a `look`.

## More shadows, blurs and mixing colors

“Shadow” in the format panel gives a shape one shadow, which diagrams.net shows too. “Effects and mixing” is for what goes beyond
that. The plus sign adds an effect on top of the others, up to eight.

- A shadow has a color, an opacity, a place, a blur and a spread, which makes it wider than the shape, or smaller.
- A shadow inside lies on the shape, along its edge, so that the shape looks pressed in.
- A blur is for all of the shape, with its text.
- “Blur of what is behind” is for cards that things are seen through, and “Glass” bends what is behind it at its edge too, and is lit
  there. Both make a fill that hides everything half as strong. “Changes along the way” lets a blur grow towards one side.
- “Rough edge” makes the edge uneven, as of chalk or torn paper.
- The eye hides an effect, and the arrow puts it over the next one.
- “Mix with below” says how the colors of the shape mix with those of the shapes below it, such as multiply or screen. The paper
  is left out, so that a picture without a background looks the same.

Most need a shape with one plain form. Tables, lanes and pictures only have the blur and the mixing. All of this is in images
and in the CSS of a shape as well. In a `.drawio` file it is kept under names of this editor, which diagrams.net does not show.
What lies behind a shape is drawn once more within it, over the color of the page: a picture without a background is not seen
through there, and real screens and components of a page are not blurred.

## Hand-drawn shapes

“Hand-drawn” in the format panel draws a shape or a line with strokes that are a little uneven. “Filling” says how the
inside is filled: hatched, cross-hatched, with a zigzag, with dashes or dots, or solid. Through all but the last, what lies
behind the shape can be seen. A shape is drawn the same each time, and its text stays as it is.

In `.drawio` files this is the sketch style of diagrams.net. The strokes are not the same ones as there. The gap, the angle
and the width of the lines of the filling, and how much the hand shakes, are taken from the file. The older comic style is
drawn as a plain shape.

## Letters

A new text is ready to be written on, and is as wide as its longest line. Pull a side of it, and it keeps that width, where its
lines break. A text that you paste gets a width right away when its lines are long.

Under “Text” in the format panel, make the text of the chosen things bold, italic, underlined or struck through, and choose
its font, size and color. “Serif” and “Monospaced” leave it to each computer which font that is.

The button beside the font has more of them:

- **“Open a font file…”** puts a TTF, OTF, WOFF or WOFF2 file of up to 30 MB into the drawing and gives it to what is chosen.
  Choose several files for regular and bold. The font goes with the drawing: it is the same for whoever opens the file, in
  pictures and prints, and in the HTML that is built. The file gets larger by the font.
  A link, an SVG and HTML get only the letters that the drawing writes in it: a drawing with 100 different Japanese letters
  mostly fits into a link. Whoever opens the link and types another letter sees that one in another font, and the format panel
  says so, until they open the file of the font. Only TTF and OTF files can be cut down like this. What the file says of
  its license is kept: a font that may not be cut goes along whole, and one that may not be passed on is left out.
- **“List the fonts of this computer”** adds them to the list, in Chrome and Edge, once you allow it. The drawing then keeps
  only the name, and on a computer without that font another one takes its place, with lines that may break elsewhere.
  “Put “…” into the drawing” brings its files along.

Before you give a drawing to others, check that the license of the font lets you pass it on. PowerPoint files name the font,
but do not bring it along. Where there is no browser, only fonts from TTF and OTF files are drawn, by the
[tool for AI](./ai.md).

“Another font…” takes a font by its name: one of your device, one of Google Fonts, or one whose CSS or font file is at a web
address. The drawing keeps the address, so the font is the same for others, and a PNG or an SVG has its letters in it. To load a
font, the browser connects to that site. The editor therefore names the site and asks first when a drawing that you open has
such a font, and remembers your answer on this device. In a `.drawio` file, it is the `fontSource` of the style, as in diagrams.net.

“Line height” is how far it is from one line to the next, in text sizes: 1.2 is the usual, 1.6 or so reads well in longer
texts. “Room at the sides” and “Room above and below” keep a text away from the edges of its shape, as in a field or a cell. “Letter spacing” adds room between the letters, or takes some away when it is less than 0. Line height and letter spacing are part of a text
style. diagrams.net has neither of these two: it keeps them in the file, and draws the text as usual.

A part of a text can look another way. While you write, choose some letters: the buttons beside the field make them bold, larger, smaller or
another color, and “As the rest of the text” takes that back. With nothing chosen, they are for what you type next. What you
set in the format panel is for the whole text, and takes the place of what its parts had.

### Where the text stands

“Place of the text” under “Text” puts a text on its shape or on one of the eight places around it, which suits icons and pictures.
“Direction” writes it in lines that go down, as in Japanese and Chinese, from the right to the left for Arabic and Hebrew, or upwards on its side. Without “Break long lines”, a text stays in one line until you begin a new one.
“Behind the text” and “Frame of the text” give the text a color of its own behind it and a line around it.
A lane has its title in its head, so it has no place to choose.

“Along the line” under “Direction” lets the text of a shape go along its outline, as on a badge, and a check mark there does the same for the
text of a line between shapes. “Place on the line” says where: a closed outline begins at the middle of its lower side, so 50 % is at the top. You
also choose the distance, which may be less than 0, and the other side of the line. For words on the inside at the bottom of a circle, choose the other side and
0 %. The text is one line then, and goes on straight where an open line ends. diagrams.net shows it in the shape as usual.

“Make the letters a shape” under “More about the text” turns the letters into a shape whose points can be pulled, painted and combined like those of any other. It looks the same where the font is missing. A text on its own becomes that shape; in a shape with a fill or a line, the letters lie in it as one of their own. They can no longer be typed into, so keep a copy, or undo. All of them get one color, that of most of the letters.

### Room for the text

More things under “Text” say how a text goes with its shape:

- “Without room” says what happens to a text that is too long. It stands over the edge, unless you choose “Smaller letters”,
  which are as large as there is room for, or “End with ‘…’”. That one also takes the most lines there may be.
- “Align both edges” makes all lines but the last of a paragraph as wide as the text may be.
- “Paragraph spacing” is the room where a new line was begun by hand.
- “Case” shows the letters as capitals or small ones. The text itself stays as it was typed.
- “Kind of underline” makes the line under the letters a double one, dots, dashes or waves. Its thickness, distance and color can be
  chosen too.
- “Weight” goes from thin to black, as far as the font has them.
- “Indent of paragraphs” moves the first line of each paragraph in, and “Lines of like length” breaks a text so that its last line is
  not left with one word.
- “No room above and below” cuts the box of the text to the capitals of the first line and the foot of the last one, so that it can be
  aligned to the pixel.
- “Forms of the letters” turns on what a font has beyond its usual letters: figures of one width, fractions, small capitals and
  others by their OpenType names, such as `ss01`. “Axes of the font” is for variable fonts: `wdth 80, slnt -5`.

A shape that is as high as its text grows instead, up to the most lines. While you write, all of a cut text is there.
diagrams.net knows none of these: the file keeps them, and the text is drawn there as usual. In the values of a drawing, they are
`long`, `maxLines`, `justified`, `paragraphGap`, `letterCase` and `underlineAs` of a `textLook`. The others are named `weight`,
`firstIndent`, `evened`, `trimmed`, `underlineThick`, `underlineBelow`, `underlineColor`, `letterForms` and `axes`. A style of a text
keeps all but how it goes with its shape.

### Lists

“List with dots” and “List with numbers” under “Text” in the format panel put a sign before each line. While you write, the same
buttons beside the field do so for the chosen lines. Or begin a line with `-` or `1.` and a space, and the list is there.

- Enter begins the next point. In an empty one it ends the list.
- Tab puts a line one step further in, and Shift+Tab back out. The numbers there are letters, and dots become circles.
- Shift+Enter goes on below a point, without a sign.
- Backspace at the start of a line takes its sign away.

A `.drawio` file has them as the lists of HTML (`ul` and `ol`), which diagrams.net shows too. In the values of a drawing, a piece
of a text says `list: 'dot'` or `'number'`, and `depth` for the steps.

## Lining up, groups and layers

With two or more things chosen, the buttons at the top of the format panel line up their edges or middles, make the
gaps between them equal (from three on), or give them one size. They go by the outermost edges of what is chosen,
and the size is that of the largest. With one shape chosen that lies in a frame or on a slide, it lines up with that.

Where the chosen shapes stand after each other, “Gap across” or “Gap down” says how far they are apart, and is empty while the
gaps differ. Type a number there, and the first shape stays where it is and the others follow.

With exactly two shapes chosen, “Swap places” puts each where the other one is. Both keep their size, and the lines stay with them.

The menu “Order and groups” makes a group and takes it apart. A press chooses the whole group, and a second press
the shape in it. The menu also locks what is chosen: it stays visible, and cannot be chosen or moved until “Unlock
everything”.

A page can have several layers. The menu ⋯ beside “Layers” in the panel on the left adds one. Where there is more than one, they
are in the list there, with what lies on each. New things go to the marked one. A layer can be hidden, locked and named like
everything else in the list, and the menu moves the marked one and deletes it with all that is on it. With something chosen,
the format panel moves it to another layer.

### Several things at once

With one thing chosen, the menu “Order and groups” selects all on the page that are like it: with the same look, fill, line or
letters, or of the same form. What is locked or hidden is left out. The menu of the right button has the first of these, too.

With several things chosen, the format panel has the part “Text and names of all”. What you type under “Text” is written on all
of them. Under “Names” you type what they are called in the list, and “Give names” names them in their order on the page: `#`
stands for a number from 1 on, `##` for the same as `01`, and `*` for the name that a thing has now.

“Number label” in the same part puts a small label on each of them, which counts them from 1 on, from the back to the front. With
one thing chosen it is in the part “Data and link”, with a field for a number of your own, such as `3b`. The counting leaves such a thing out.

“Select the same part everywhere” in the menu of the right button (Ctrl+Alt+A) also chooses the same part of the other variants
of a component, or of the other frames beside this one, such as the title of every card. What you change then changes in all of
them. It goes by the name of the part, or by its place among those of its form.

### Scale with lines and text

Handles change the size of a shape, and leave its lines and letters as they are. To make a finished drawing larger or smaller as a
whole, choose “Scale with lines and text” in the menu “Order and groups”. The handles then take along lines, letters, corners,
shadows, room and all that lies in the shape. In the format panel you give the size in percent instead. “Done” or Escape
is the end of it. Small signs of a set size, such as the plus of a folded container, stay as they are.

### Texts that are hard to read

Under “Text”, the format panel shows how well the chosen text stands out from what is behind it, by the guidelines for the web
(WCAG 2): AA from 4.5 on, AAA from 7 on, and less for large letters. “Fix the color” makes a color only as much lighter or
darker as it needs. With nothing chosen, “Hard to read” lists all such texts of the page, and fixes them at once. What lies
on a picture or a gradient is not judged.

### Other ways to see the drawing

- Shift+O shows only the outlines of the shapes, without their colors, pictures and effects. What lies behind something
  else is easy to find and to take hold of there. Shift+O leads back.
- “Show the pixels” shows the dots that a picture of the drawing has at its own size. Zoom in to see whether an edge is sharp.
- Ctrl+\ hides the bar and the panels.

The menu of the right button on an empty place has all three. They change only what you see, and not the drawing.

### Rulers and guide lines

Shift+R shows a ruler at the upper and the left edge of the drawing, and so do the menu of the right button on an empty place
and “Show rulers” in the format panel. Shift+R hides them again. The part of a ruler that what is chosen takes up is colored.

- Drag out of a ruler to put a guide line on the page. It stops at the edges and the middles of shapes, unless you hold Ctrl
  or ⌘, and its place stands beside the pointer.
- Drag a line to move it, and back into its ruler to be rid of it.
- With nothing chosen, the format panel has a list of the lines. There you add one, type its exact place, or remove it.

What you move or pull stops at the lines. They belong to the page and are saved with it, in a `.drawio` file in a word of our
own. While the rulers are hidden, the lines are hidden too and nothing stops at them. Pictures, prints and a drawing with
`readOnly` have none of this.

### The list of what is on the page

“Layers” at the edge of the panel on the left lists the pages, and below them everything on the page that is shown: what is in front comes first, and what lies
in a container or a group is one step further in. In a frame with auto layout and in a table, the order is that on the page.

- Press a line to choose the thing. With Shift or Ctrl it is added to what is chosen.
- The eye hides a thing, and the lock keeps it from being chosen. This is also the way back to what is hidden, and
  unlocks one thing alone.
- Drag a line to change what is in front, or drop it on a container to put it there. It keeps its place on the page. With
  the keyboard, Alt and the up or down arrow move a line past its neighbor.

- Where there are many lines, “Find by name” above them leaves only those with the words in their name, and what they lie in.
- Double-click a line, or press F2, to give the thing a name. The format panel has the same field. An empty name takes
  it away.

Without a name, a thing goes by that of its component, by the text on it, or else by its form.

### Tags

A tag is a name that things share, wherever they lie: `draft`, or `phase-2`. Choose some things and add it under “Tags” in the
format panel. With nothing chosen, the panel lists the tags of the page. A press on one chooses all that have it, and the
eye beside it hides them and brings them back. What is hidden is not in pictures and prints either, and the lines to it go along.
A style rule can be only for things with a tag. `.drawio` files keep them as `tags`.

## Arranging by the lines

With two or more shapes chosen, the buttons under “Arrange by the lines” find new places for them all at once:

- “Flow down” and “Flow to the right” put each shape after those whose lines lead to it, in rows or in columns.
  Where the lines go in a circle, some of them lead back.
- “Tree down” and “Tree to the right” put what comes from a shape beside each other, and the shape in the middle of
  them. The lines go from the middle of one side to the middle of the other.
- “Organization chart” is such a tree where the last ones hang one under the other, so that it does not get so wide.
- “Mind map” puts the first shape in the middle, and what comes from it on its left and right.
- “Rings around the first one” puts the shape where the lines begin in the middle, and the others on rings around it.
- “One circle” puts all of them on a circle.
- “Groups by their lines” brings together what many lines join, which shows the groups in a large drawing.
- “Tidy up where they stand” keeps the drawing as it is, and puts what stands roughly in a row or a column exactly in one.
  What is too close goes apart.
- “Move apart what overlaps” only moves shapes that lie on each other or have less than 10 pixels
  between them, by as little as it can.
- “Only find new ways for the lines” leaves the shapes where they are.

“Space between” says how far apart they stand, and “The other way round” lets what goes down go up, and what goes to the
right go to the left. Both are for the next press of a button. What only moves apart has a quarter of the space between.

While you point at one of the buttons, dashed lines show where everything would go.

With nothing chosen, all of the marked layer is arranged. With one container chosen, it is what lies in the container,
which keeps its size, as long as lines join it there and it has no auto layout. What is locked stays, and so do lifelines. What lies in a container goes along with it, and
a line to such a shape counts as a line to the container.

The lines between the shapes find new ways, without the corners that were put in by hand. Moving apart leaves those
as they are. One press of “Undo” brings everything back.

A container can do this by itself. Choose it, and pick a way under “Arrange what is in it” in the part “Container” of the format
panel. From then on, whatever you put into it, take out of it or join in it finds its place, and the container is as large as that
asks for. “By hand” ends it. `.drawio` files keep it, with the words that diagrams.net has for its own layout containers.

## Containers

A container holds shapes under a title: a lane of a flow, for example, or the parts of a system. The list of shapes
has one with its title on top and one with its title on the left side. Any other shape becomes a container with “Holds
shapes” in the format panel.
The “Position and size” of what lies in a container are told from the corner of that.

Drag a shape over a container, and an outline shows that it would go in; let go beside it, and the shape comes out.
What lies in a container moves with it, is copied with it, and is deleted with it. Take hold of the container by its
title: a press below that is for what lies in it.

The sign at the title folds a container to its title and opens it again. A line to something in a folded container ends
at the container for that time.

Without a mouse, choose a shape and pick its container under “Lies in” in the format panel. The panel also folds a
container, and has the side and the size of its title and the color below it. The size of a container follows
what lies in it only with [auto layout](#auto-layout): without it, make it larger yourself when you need room.

### When a container gets another size

What lies in a container stays where it is, seen from the top left corner. Choose a shape in it and say under “With the
container” in the format panel to which sides it holds instead:

| Hold sideways, hold up and down | When the container gets larger, the shape         |
| ------------------------------- | ------------------------------------------------- |
| Left, top                       | Stays where it is                                 |
| Right, bottom                   | Goes along with that side                         |
| Left and right, top and bottom  | Grows, with the same room at both ends            |
| Center, middle                  | Goes along with the middle                        |
| In proportion                   | Gets another place and size as the container does |

So you see how a screen looks on a phone and on a tablet by pulling one side of it. In a frame with auto layout, the
frame finds the places, and there is nothing to choose here. A copy of a component that has another size than the
component holds things to its own sides.

### Cutting off what reaches beyond a frame

A frame that is a screen shows nothing beyond its edge. Choose it and switch on “Cut off what reaches beyond it” under
“Container” in the format panel: a row of cards then ends at the side of the phone, and a picture may be larger than the
place that it fills. The corners are cut off as round as those of the frame.

What is hidden stays in the drawing, and is chosen in [the list of what is on the page](#the-list-of-what-is-on-the-page).
Pictures, prints and “Try the screens” cut it off too, and the CSS says `overflow: hidden`. A `.drawio` file keeps this in
a word of its own, so diagrams.net shows all of it.

### Frames that scroll

Choose under “Scrolls when tried” whether the frame scrolls up and down, sideways or both ways. That cuts off what
reaches beyond it too. In “Try the screens”, a wheel, a finger or the arrow keys then bring the rest into sight, as far as
the content goes. A frame may lie in another one that scrolls, such as a row of cards on a long page.
What should stay where it is, such as a title or a bar with buttons, lies beside the frame. Or it lies in the frame, before
the rest of it: choose it, and switch on “Stays when the frame scrolls”. A round button over a long list is made that way.

While you edit, nothing scrolls: make the frame larger for a while, or choose what is hidden in the list. A frame that is
turned does not scroll.

### Columns, rows and squares

Choose a container or a frame and switch on “Show columns” under “Layout guides” in the format panel. It then has columns
over it, and what you move in it, or pull larger, stops at their edges. You choose how many there are, how far apart, and
the margin at the left and the right. The columns are as wide as the frame has room for.
Rows are made in the same way, one below the other.

“Show squares” puts a net of squares over the frame, 8 wide at first. What you move or pull in the frame then keeps to the
squares in place of the grid of the page, and to the corner of the frame wherever that is.

They are only there while you edit: pictures, prints and a drawing with `readOnly` do not have them. A `.drawio` file
keeps them in a word of its own. In a frame that is turned, the columns are seen, and nothing lines up with them.

## Auto layout

A frame with auto layout puts what lies in it side by side or from top to bottom, and is as large as that. Write more
on a button, and the button, the frame around it and everything beside it make room. Use it for cards, buttons, lists
and whole screens.

There are three ways to a frame:

- Take “Frame, auto layout” from the screens in the list of shapes, and drag shapes into it.
- Choose shapes on the page and press Shift+A, or “Frame with auto layout” in the menu “Order and groups”. The frame
  goes around them where they stand, and takes over their direction and the gap between them.
- Choose a container, and give it a “Direction” under “Auto layout” in the format panel.

Drag a shape in the frame to change the order, or press an arrow key. What is dropped on the frame goes to the place
where the pointer is. The panel has the gap, the padding, and where things stand when there is room to spare.

“Width by” and “Height by” say how long each side of a shape is:

| Choice          | The side is as long as                          | For                              |
| --------------- | ----------------------------------------------- | -------------------------------- |
| Fixed           | You made it                                     | Every shape                      |
| Fit the content | The text, or what lies in the frame             | Frames, and shapes with a text   |
| Fill the frame  | The room in the frame; several of them share it | Shapes in a frame, if not turned |

Pull a side by hand, and it becomes fixed. A frame cannot fit what fills it: when you choose “Fill the frame” along its
direction, the frame becomes fixed there.

A side that fits the content or fills the frame can have a least and a most length: switch on “Limit how small and large
it gets”. 0 is no limit. A text with a most
width goes on in the next line there, if its text wraps.

“Wrap into several lines” lets a frame that is laid out side by side go on below when it has no more room, as a list of
tags does. The frame has to have a width for that: a fixed one, or a most width. For cards in a grid, let them fill the
frame and give them a least width: as many as fit stand in a line, and share it.

“Grid” as the direction puts the shapes into columns that are all equally wide. Choose how many there are, and how many of
them a shape goes over. “Fill the frame” makes a shape as wide as its columns.

“Place freely, outside of the auto layout” takes a shape out of the order: it stays where you put it, such as a badge on
the corner of a card. When the frame gets another size, it goes by what you chose under “With the container”.

In a frame that is laid out side by side, “First lines of the texts” lets texts of different sizes stand on one line, such
as a price and its currency.

A `.drawio` file keeps the auto layout in words of its own. In diagrams.net everything stands in the same place, and
does not move by itself.

## Components

A component is a shape that you use in many places, such as a button or a card. Change the component, and all its copies
change with it, on every page.

- Choose a shape, a frame, or several things, and press “Make a component” in the menu “Order and groups”, or
  Ctrl+Alt+K. Several things become a group.
- Every copy that you make of it from then on belongs to it: with Ctrl+D, by copying and pasting, or from the list
  “Components” under “Assets”.
- Change a copy, and only that copy changes. The other parts of it still follow the component.

While you edit, a component has a sign and its name over it, so that you can tell it from its copies. Of a variant you see
which one it is too. In a frame, where the name would lie on what is above, only the sign is there until you choose it. Pictures and prints do not have the names.

What you changed in a copy stays when the component changes. That goes for each value: a button with a text of its own
still takes a new color. If you give a copy the same value as the component, it follows the component there again.
Where a copy stands, how it is turned, and whether it is hidden or locked is never taken from the component.

With a copy chosen, the format panel shows the component, takes back what the copy has of its own, or detaches the copy.
With a component chosen, it has its name, and a button that makes it a normal shape again. The copies of a component that
is deleted stay on the page as normal shapes. So do those of one that you cut and paste.

A component can have variants, such as a button that can be pressed and one that cannot. Choose the component and press
“Add a variant”: a second one appears below it, which you name and change as you like. With a copy chosen, the panel has
a list of the variants. The copy becomes the one you choose and keeps what you changed in it, such as its text. A button
inside a copy of a card can be another variant than in the other cards. The variants do not follow each other: a new
color goes into each of them, or into a [style](#styles) that they share.

Say what may be different in the copies, so that nobody has to look for it. Choose something in the component, and type a
name in the panel under “What copies can change”:

- **Its words**: each copy has a field with that name, such as “Label”.
- **Show or hide it**: each copy has a check box, such as “Badge”.
- **Another component here**: for a copy of another component, such as an icon. Each copy of the card has a list of all
  components to choose from.

Things with the same name are changed together. For a frame there is “Copies put in here what they like”: what lies there in the
component is only what a new copy begins with, and later changes there do not go to the copies.

“Description” and “Web page about it” tell others how the component is meant. They see both when they choose a copy, and the
description when the pointer rests on it in the list.

Variants can differ in more than one thing, such as a button in two states and two sizes. Choose a variant, type a name
like “Size” into “New property” and press the plus sign. Each variant then has a name and a value for every property, and
the panel of a copy has a list for each. When you choose “Large”, the copy becomes the large variant that is most like it
in everything else, so a disabled button stays disabled if there is a large disabled one. You do not need a variant for
every combination.

Variants can react while you [try the screens](#screen-flows). Choose a variant and say in the panel what a copy of it
becomes “When pressed” and “Under the pointer”. For a switch, let “Off” become “On” when pressed, and “On” become “Off”.
What was pressed stays that way until you start again; what the pointer does ends when it leaves. A finger is never over
something, so do not hide anything important there. A line that begins at a copy leads on when it is pressed, instead of
changing it. In your own code, `createPlayer` needs the whole `diagram` for components that lie on another page.

A component can hold copies of others, such as a card with a button in it, but not a copy of itself. A `.drawio` file
keeps components in words of its own. In diagrams.net the copies look the same, but do not follow the component.

## Styles

A style is a color, a text or a length with a name. Use it in many places, change it once, and all of them change, on every page.

- The colors that open beside “Fill”, “Line” and “Text color” have the colors with a name below them. A press on one lets the shape go by it,
  and “Make a style” gives the color of the shape a name.
- Choose a shape, and press the plus sign under “Styles” in the format panel to make a style of its fill, its line, the
  color of its text, or its text. A style of a text has the font, its size, and whether it is bold, italic, underlined or
  struck through. Its name can be typed at once.
- A length is for the width, the height, the corner radius, the line width and the opacity (in percent) of a shape, and for
  the gap and the padding of a frame that lays out what is in it. Point at the field of the number: the “#” button offers
  the lengths with a name, or makes one of the number. Another number lets go of it. A width or a height that goes by the
  content or by what is around has no such button. Chosen
  under “Words” of a shape, its number is the text. Let
  all cards go by one length, and change the room in them in one place.
- Choose other things, and choose the style in the same place.
- Choose nothing, and the panel lists all styles of the drawing. Change, rename or delete them there. The plus sign
  adds a color or a length.

In the [dark theme](#size-words-and-theme) each color becomes one that suits dark paper. To choose it yourself, switch on
“In the dark theme” under a color of the list, and pick one: a green brand may be amber there. Pictures for a dark page have
it too, the CSS says `light-dark(…)`, and so does a `.drawio` file, which diagrams.net understands.

Two more kinds of styles are not about the look:

- **Words** are what shapes say. Change them once, and every button that says “Order” says “Buy”.
- **Shown or hidden** is a switch for all that goes by it, such as the badges of a sale.

Give a shape another color or length by hand, and it goes by the style no longer. A deleted style leaves everything as it looks. The
copies of a [component](#components) go by the styles that the component goes by.

Styles belong to one drawing: what you copy into another one keeps its look, but not the style. To use them in several
drawings, make a [kit](#kits-components-of-other-drawings). A `.drawio` file keeps
them in words of its own.

“Nearly a style” lists the colors of the page that look like a style but do not go by it. A press lets them go by it, and
“Use the styles for all” does so for the whole list.

### Modes

A mode is another set of values for the styles: a dark app, another language, a brand of a customer. Choose nothing, and add
one with the plus sign beside “Styles”. It begins as everything is now. While it is chosen under “Mode”, what you change in the
list of styles is changed for this mode only. Choose “Standard” to go back.

A frame can be in a mode of its own, together with all that lies in it: choose it, and take one under “Mode in here”. Two
copies of a screen show the day and the evening, or English and German, side by side. What you drag into the frame takes its
values.

A [kit](#kits-components-of-other-drawings) has the values of the mode that its drawing was saved in.

### The colors of what is chosen

Choose several shapes, or a frame with others in it, and the format panel lists the colors in them: fills, lines, shadings
and texts, each with the number of places where it is. Change one, and it changes in all of them, so that a card or a whole
page gets another color at once, without a style. What goes by a style there goes by it no longer. The list is left out
where there are more than 24 colors or 2,000 shapes.

Every color opens with its code on top. Type or paste one there: `#1f5fbf`, `rgb(31 95 191)`, `hsl(…)` or `oklch(…)`. In Chrome and
Edge, “Pick from the screen” takes a color from anywhere on it.

## Kits: components of other drawings

A kit is a drawing whose components and styles are used in others. It is a file like any other: make the components of
your team in one drawing, save it, and open it in the next one with the folder button of “Kits”, under “Assets”.

- Press a component of the kit, or drag it onto the page. It is a copy, as one of the drawing's own components would be:
  you can change it, switch its variant and detach it.
- Choose a style of the kit for any shape, in the same place as the styles of the drawing.
- When the kit has changed, open its file again. All copies and all that goes by its styles take what is new, and keep
  what you changed in them. The file may have another name by then: the editor knows it by its pages.
- Remove a kit with its bin button. Its copies stay as normal shapes.

A drawing holds a copy of its kits, so its file is complete and opens without them, and nothing changes in it until you
update. To change a component of a kit, change it in the drawing that it comes from. What a kit uses from other kits
itself becomes normal shapes and colors. `.megu` and `.drawio` files keep kits; a `*.flow.json` file does not.

An app gives kits with `kits`. A kit comes into the drawing with the first component that is used of it. When the app
gives another version later, the kit has a button “Update”, so the reader says when their drawing changes.

```tsx file=WithKits.tsx
import { DiagramEditor, readDiagram } from 'meguri/preact';

const parts = await readDiagram(await (await fetch('/parts.megu')).blob());

export default function WithKits() {
  return (
    <DiagramEditor label="Sign up" kits={[{ id: 'team', name: 'Team parts', diagram: parts }]} />
  );
}
```

Keep the `id` the same for all versions, because the drawing finds the newer one by it, and read the drawing once, not
each time the page is drawn.

## Catalogs: the real components of a design system

A catalog that [Soroe](https://github.com/aozame-io/soroe) or [Storybook](https://storybook.js.org/) has built can be used
as a library of parts. Its components stand under “Assets”, beside the shapes, and in the drawing they are the real ones,
not pictures of them. There are two ways to one:

- **On the web:** type the address of the catalog into the field and press “+”. The address of any of its pages does.
- **From your computer:** choose the folder that the build has written, with “Folder”, or the same packed as a ZIP. The app
  keeps a copy, so it works without a network. After another build, choose the folder again: the new one takes the place
  of the old one, also in the drawings.

“Try a sample” opens a published catalog, to see what this is. Then:

- Press a component, or drag it onto the page. The search finds single stories too, such as “Button: Danger”.
- Choose it, and the panel has its stories and its props: texts, numbers, choices and check marks. Props that take
  functions, lists or elements cannot be set here.
- “Copy the code” gives the component with the props that it has in the drawing, for the code of the app.
- A double click lets you use the component itself, and a press beside it ends that.

An app opens a catalog with `openCatalog` and gives it with `catalogs`. With `defaultCatalogUrls` or `catalogUrls` the
reader can open more of them:

```tsx file=WithCatalog.tsx
import { DiagramEditor, openCatalog } from 'meguri/preact';

const parts = await openCatalog('https://aozame-io.github.io/soroe/demo/showcase/');

export default function WithCatalog() {
  return <DiagramEditor label="Checkout" catalogs={[parts]} defaultCatalogUrls={[]} />;
}
```

`openCatalog` throws a `CatalogError` when there is no catalog to read; its `problem` says why.

The buttons for a folder and a ZIP are there with `onCatalogFiles`. `copyOf` finds the catalog in those files, and
`openCopy` opens it. The copy is plain data that IndexedDB can hold. Give what you opened in `catalogs`; its cross calls
`onCatalogRemove`.

- **Its code runs apart.** A catalog is a program from elsewhere, so each component is in a sandboxed `<iframe>` that
  cannot reach the page around it. An address that only a file names is never loaded by itself: the list says that
  the drawing has components from there, and you decide whether to open it.
- **A drawing holds no copy of a catalog.** Somebody who gets a drawing with components from your computer sees boxes with
  their names, until they take in the same catalog. For a drawing that others open, a published catalog is easier.
- **The catalog has to be readable from other sites** (`Access-Control-Allow-Origin`), as on GitHub Pages. `soroe dev` can be read
  from pages on the same machine only. A catalog at the same origin as the editor gets no storage, so a story that needs
  `localStorage` fails there.
- **Sizes:** what you put on the page takes the size of the component, and follows it while you set props, until you give it
  a size yourself. A component that fills its window keeps the width that it begins with. Catalogs made with Soroe before
  0.1.0-alpha.10 do not say how large a component is.
- **Texts:** the address of a story takes letters and digits of any language, spaces, `-`, `_`, marks such as `、。！？` and
  hex colors, but no other symbols and no emoji. The panel says so when a text would be dropped. It stays in the drawing and
  in the copied code. Catalogs made with Soroe before 0.1.0-alpha.10 take only Latin letters and digits.
- **A newer catalog** is used the next time the drawing is opened. The drawing holds only what was set, so all else follows
  the catalog. When a story or a prop is gone, the panel says so, and what was set stays in the file.
- **Pictures and prints** show the components themselves where the editor is a page of that catalog, once they have been in
  sight on the page that is open. Fonts from files, and pictures from other sites, are left out. Of a catalog at another
  address they show a dashed box with the name of the component and what was set: a browser lets no page look into a
  frame from elsewhere. Other programs show the box with the name.

## Tables

The list of shapes has a table, one with a title, and one of lanes for a flow through several departments. The first
press chooses the whole table, the next one a cell. Hold Shift and press another cell to choose all cells up to it.

With the whole table chosen, the format panel has the number of its rows and columns, and a color goes to all cells.
With cells chosen it has buttons that add, move, delete and select rows and columns, and that merge cells or split them
again. A merged cell shows the text of its first cell; the others come back when it is split.

More buttons draw and remove lines: all of the chosen cells, those between them, those around them, or those on one side. With
the whole table chosen they are for all of its cells. The last two make rows as high as each other, or columns as wide, in
the room that the chosen ones have.

Pull a cell at its right or lower edge to make its column or row larger, and the table grows with it. A table that is
pulled itself shares its new size among its cells. Dragging a cell moves the whole table.

Cells that you copied in a spreadsheet can be pasted. With a cell chosen they go into the table from there on, and it gets
the rows and columns that are missing. With no table chosen they become a new one.

Tab ends the writing in a cell and goes on in the next; after the last cell it adds a row. The arrow keys go from cell to
cell, and Delete empties the cells that are chosen. Tables are written to `.drawio` files as diagrams.net has them.

## Tables of a database

“Database table” under “Entities and relations” in the list of shapes is a table with a row for each column. Tables that come
[from a text](#from-a-text), of SQL or of an entity relationship diagram, are the same.

With a table chosen, the format panel has its name, its description, and its columns. Press a column there or on the page to change its
name, its type, its default value and its description, to make it a key or required, and to move or delete it. “Refers to” makes it a foreign
key: it gets the type of the key there, and a line leads to it. “When that is deleted” is the `ON DELETE` of that key.
“Add a reference to” adds the column as well: `user_id` for the table `users`.

What the panel does is only text, so you can write a row on the page too, in this form:

```text
FK, NN  user_id: bigint = 0  (who ordered)
```

Before the name stand the keys: `PK` for the primary key, `FK` for a foreign key, `NN` for a required column (`NOT NULL`), and `UK`
for a unique one, and `IX` for an index. Columns that are only unique together, or in one index, have the same number: `UK1`, `IX1`. A second
number is their place when it is not that of the rows: `IX1.2`. The name of the table can have a description
in brackets as well.

With nothing chosen, “Tables of this page” in the format panel lists all tables, so that you can go to one and change it without looking for it in the drawing.
“Check of the tables” below it says what may not be right yet: a table without a primary key, a
foreign key without a line, or one with another type than what it refers to. A press on it goes there.

“Export the tables (SQL, Drizzle)…” in the File menu shows the tables on the page as SQL or as a schema of Drizzle for PostgreSQL, MySQL or SQLite. For a text that lists the
columns of each table, [make a document](#documents-of-a-drawing). Types that a database does not have get the name that they have there. Indexes get names of their own.

The schema of Drizzle is for version 0.45 and for 1.0. It has no `relations`, as those are written another way in each of the two. A type
that Drizzle has no function for gets a `customType`, and a type for SQLite becomes one of the five that Drizzle has there.

A drawing does not hold all that a database can have. When you insert SQL or a schema of Drizzle with a `CHECK`, a view, a trigger, or an index with more than its columns (a condition, an
expression, another order), a window says what did not come into the drawing and how often, and so does the format panel
with the whole diagram chosen. Where a key `REFERENCES` a table that the text does not make, its name is told, below the field
with the text as well. Settings of storage, such as `ENGINE`, and rows (`INSERT`) are left out without a word.

In code, `writeSql` does the same. It works on a server too, and throws a `DiagramError` when there is no such table on the page.

```ts file=sql.ts
import { diagramFromText, writeSql } from 'meguri/react';

const diagram = diagramFromText('CREATE TABLE users (id bigint PRIMARY KEY, mail text NOT NULL)');
await Bun.write('users.sql', writeSql(diagram, { page: 0, dialect: 'mysql' }));
```

`writeSqlChanges` writes only what changed between two states of a drawing, as a migration for PostgreSQL. Tables and columns are known by their ids, so one with another
name is renamed and keeps its rows. All of it is in one transaction. A comment marks the place for statements of your own that move data: the new columns are there by then, and the old ones
still too, under their old name or with `__gone` behind it. The keys have to have the names that PostgreSQL gives them, as after `writeSql`.

```ts file=sql-changes.ts
import { writeSqlChanges, type Diagram } from 'meguri/react';

export const migrationOf = (before: Diagram, after: Diagram) => ({
  up: writeSqlChanges(before, after),
  down: writeSqlChanges(after, before),
});
```

`databaseOf` gives the tables of a page as data, such as for an app that makes its forms from them: each with its `name`, `note` and `columns`, and
which columns refer to which in `references`. The ids of tables and columns stay the same when they are renamed.

```ts file=tables.ts
import { databaseOf, type Diagram } from 'meguri/react';

export const listOf = (diagram: Diagram): string[] =>
  databaseOf(diagram).tables.map(
    ({ name, columns }) => `${name}: ${columns.map((column) => column.name).join(', ')}`,
  );
```

### Tables from a free drawing

You can draw first and decide later what it means. Write the name of the table in a box, and a column in each line below it, such as `id bigint`,
`mail (UK)` or only `name`. Then choose the box and press “Make a database table” in the format panel, or in the menu of the drawing. Texts that
lie on a box, one below the other, are read as well. A column that is called `id` becomes the primary key, and a box with only a name gets one.

- Lines between the boxes become relations. With only a line chosen, “Make a relation of tables” makes tables of the boxes at its ends too.
- Many of the table that the line goes to belong to one of the other, and it gets the column for that. When one of them has the column
  already (`user_id` for `users`), it is that one that refers. `1:N`, `N:1`, `1:1` or `N:M` on the line says it as well, and “Refer the other way” turns it around.
- Several things can be chosen at once. Notes stay as they are, and so does a box that has other boxes in it.
- Tables can be moved as before, and can stand among all other shapes.

“Back to a free drawing” makes them the shapes and lines that they were, with what you have changed since. The file keeps how they were, so this
works after it was saved, too.

Who writes a `.megu` file without the editor, such as an AI, needs no more than `means`. `readDiagram` makes the table or the relation of it:

```json
{ "kind": "shape", "id": "users", "parent": "layer", "shape": "rectangle", "box": [0, 0, 160, 80],
  "text": "users\nid bigint\nmail text", "means": { "as": "table" } },
{ "kind": "line", "id": "has", "parent": "layer", "from": { "thing": "users" }, "to": { "thing": "orders" },
  "means": { "as": "relation" } }
```

Leave out `was`, which holds how a thing was before. In a `.drawio` file, `meguriMeans=table` in the style says the same.

Press the line between two tables, and the panel also says what it means: which column refers to which table, one to many or one to one,
whether it is required, and what happens when that row is deleted.

### Change the tables without an editor

`changeTables` changes the tables without an editor, such as from a list of them in your app. It returns the new drawing, and new tables get a
free place in it. Tables and columns are named by the ids that `databaseOf` gives.

```ts file=change-tables.ts
import { changeTables, type Diagram } from 'meguri/react';

export const withTags = (diagram: Diagram): Diagram =>
  changeTables(diagram, (tables) => {
    const tags = tables.addTable();
    tables.changeTable(tags, { name: 'tags' });
    const word = tables.addColumn(tags);
    tables.changeColumn(word, { name: 'word', type: 'text' });
    tables.setKey(word, 'NN', true);
  });
```

## Designs for DynamoDB

DynamoDB has no joins, and finds things only by their keys. So a design for it begins with what is to be read, and not with the tables. “Design for
DynamoDB” among the [templates](#templates) has three kinds of cards:

- **Access patterns**: what has to be read, and what is known by then
- **The table**, with its key and its indexes (GSI and LSI)
- **The kinds of items** in the table, with what their keys are made of

From each access pattern a line leads to the key or the index that answers it. The lines are made by what the cards say, and follow each
change. What stands on them is the call: `GetItem` or `Query`. An orange one costs more than it has to, because something is filtered, sorted afterwards or read once more.
A red one is a `Scan`: no key and no index answers it, so the whole table would be read.

With nothing chosen, the format panel lists how each access pattern is read, and what may not be right yet: a partition that takes all requests, two kinds of items
with the same key, or a number in a text key, where 10 comes before 9. With a row chosen, it has the condition for the keys, and a
field to write in the row.

All that a design knows stands in these rows, so you can write the whole design as a text as well. “Insert from text” takes it, and so does a file that
ends in `.dynamo`:

```text
dynamodb

reads Access patterns
  A customer: Customer by customerId
  Orders of a customer: Order by customerId sorted orderedAt desc
  Orders to send: Order by status sorted orderedAt

table Shop
  key: PK, SK
  GSI1: status, orderedAt (INCLUDE total)

item Customer
  PK = CUSTOMER#{customerId}
  SK = PROFILE
  name: S

item Order
  PK = CUSTOMER#{customerId}
  SK = ORDER#{orderedAt}#{orderId}
  status: S
  orderedAt: S
  total: N
```

| Row                                  | What it says                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `Order by customerId, orderedAt..`   | Find orders by a customer, and by a time in a range (`..`)                                 |
| `Customer + Order by customerId`     | Read several kinds of items at once                                                        |
| `sorted orderedAt desc`              | The order they have to come in                                                             |
| `key: PK, SK`                        | The partition key and the sort key of the table. `SK: N` is a number                       |
| `GSI1: status, orderedAt`            | A global index. Several attributes in one key are joined by `+`: `GSI1: shop + status, at` |
| `local LSI1: PK, total`              | A local index                                                                              |
| `(KEYS_ONLY)`, `(INCLUDE total)`     | What the index has of the items. All of it when nothing is said                            |
| `SK = ORDER#{orderedAt}`, `total: N` | An attribute that is made of others, and one with its type                                 |

With several tables, the title of an item says which one it is in: `item Order in Shop`.

“Export the DynamoDB design…” in the File menu writes the tables with their keys and indexes as CloudFormation (JSON), as the input of
`aws dynamodb create-table`, or as a document in Markdown with the access patterns. Nothing is sent to AWS. The other way, a CloudFormation template or the
output of `aws dynamodb describe-table` becomes a design when it is opened or inserted. These files know nothing of access patterns and items, so you add those yourself.

- Only JSON is read, and no YAML. Of a template, only its tables come in, and names that are made by functions such as `!Sub` do not.
- How often something is read or written, and how large it is, is not looked at. The lines say what a key can answer, not what it costs.

## Designs for MongoDB

A design for MongoDB begins with what is to be read as well. “Design for MongoDB” among the [templates](#templates) has two kinds of cards: the access patterns, and the
collections with their fields, references and indexes.

From each access pattern a line leads to the index that answers it. It says what `explain()` of MongoDB would say:

- **Blue**: `IXSCAN` with an index, or `_id`
- **Orange**: more work than it has to be. With `+ filter`, more is looked at than is given back. With `+ sort`, what is found is sorted in memory
- **Red**: `COLLSCAN`. No index answers it, so the whole collection would be read

A grey line shows which collection a field refers to. With nothing chosen, the format panel lists how each access pattern is read, and what may not be right yet: an index that another one makes needless, an index over
two lists, or a reference that `$lookup` cannot follow without reading everything.

In an index the order of the fields counts. Put those first that are known, then those that say the order, and then the ranges.

You can write the design as a text too, in “Insert from text” or in a file that ends in `.mongo`:

```text
mongodb

reads Access patterns
  A customer by e-mail: customers by email
  Orders of a customer: orders by customerId sorted orderedAt desc
  An order with its customer: orders + customers by _id
  Orders to send: orders by status sorted orderedAt

collection customers
  _id: objectId
  email: string (required)
  index email (unique)

collection orders
  _id: objectId
  customerId: objectId -> customers (required)
  status: string
  orderedAt: date
  lines: object[]
  lines.quantity: int
  index customerId, orderedAt desc
```

| Row                                      | What it says                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| `orders by customerId, orderedAt..`      | Find orders by a customer, and by a time in a range (`..`)                          |
| `sorted status, orderedAt desc`          | The order they have to come in                                                      |
| `orders + customers by _id`              | Find an order, and join its customer with `$lookup`                                 |
| `email: string (required)`               | A field with its type. `string \| null` can be empty                                |
| `lines: object[]`, `lines.quantity: int` | A list, and a field of what lies in it                                              |
| `customerId: objectId -> customers`      | It holds the `_id` of a customer                                                    |
| `index customerId, orderedAt desc`       | An index. A field can also be `hashed`, `text` or `2dsphere`                        |
| `(unique)`, `(sparse)`, `(expires 3600)` | At the end of an index. `expires` removes a document so many seconds after its date |
| `(partial)`                              | The index has only some documents. No access pattern is planned with it             |

“Export the MongoDB design…” in the File menu writes a script for `mongosh`, which makes the collections with the types of their fields (`$jsonSchema`) and their indexes, or a document in Markdown. meguri
does not connect to a database: you run the script yourself. MongoDB then refuses documents that do not fit to these types, so try it on a copy first when there is data already.

The other way, a `.metadata.json` of `mongodump` becomes a design when it is opened or inserted. So does what this prints in `mongosh`:

```js nocheck
EJSON.stringify(
  db
    .getCollectionInfos({ type: 'collection' })
    .map((one) => ({ ...one, indexes: db.getCollection(one.name).getIndexes() })),
);
```

- Only the types of a validator are read. References and access patterns are not in these files, so you add those yourself. A collection without a validator has only its `_id` and its indexes.
- How much data there is and how often it is read is not looked at. MongoDB chooses with that in mind, so ask `explain()` when the database is there.
- `text` and `2dsphere` indexes can be drawn and written, but no access pattern leads to them.

## Pictures

Paste a picture, let its file go over the drawing, or press “Picture or video from a file” in the list of shapes. PNG, JPEG,
GIF, WebP, AVIF and SVG can be shown. A picture larger than 400 pixels is made smaller on the page, and goes into the
file as it is, so large pictures make large files. The text of a picture stands below it.

With a picture chosen, “Picture” in the format panel says how it lies in its frame: all of it, filling the frame, or stretched to
the form of the frame. “Light and color” in it changes the brightness, the contrast, the saturation and the warmth. The picture in the
file stays as it is, and “Back to its own colors” takes the change back.

A video (MP4 or WebM, up to 20 MB) comes in the same way. While you edit, it is one picture from the video with a sign on it. It
plays in “Try the screens” and when you [present the pages](#presenting-the-pages), and what stands before it in the drawing is seen
before it. At first it starts by itself, without a sound, and begins again at its end. “Video” in the format panel has “Starts when it is pressed”, “Stops
at its end” and “With sound”. While you try the screens, a press stops it and another one lets it go on; when you present, it always
starts by itself. Where the browser does not let one with sound begin by itself, it waits for a press. The video is in the file of the
drawing, and pictures and prints have the one picture of it. A moving GIF comes in as a picture, and moves in “Try the screens”.

Double-click a picture, or press “Crop" in the panel, to cut a part out. All of the picture is then seen faintly, the
handles cut, and a drag on the picture pushes it along behind the frame. Escape, Enter or a press elsewhere is the end of it, and
“Show all again” takes the crop back. The file keeps the whole picture: when a part of it is not for others to see, cut the picture itself before you put it in. To write under a picture,
choose it and type.

An SVG can become shapes that you change one by one: choose it and press “Turn into shapes”, or paste the text of an SVG file. Its
forms, colors, gradients and texts come along. Clip paths, masks, patterns and filters do not, and pictures in it only when they
are in the file. The button is not there for a picture that is cropped or has a text under it.

HTML comes in as a picture of how it looks: paste its text, let an `.html` file go over the drawing, or press “Picture of HTML” in the list of
shapes, where you can also say how wide it is laid out. Paste the HTML and CSS of a component to have it in the drawing as it looks.
The picture keeps its HTML, also in the file, and “Edit the HTML” in the format panel changes it and draws it again. It is drawn
once, in three times its size, and goes into exports and prints as any other picture. Scripts do not run, and nothing is loaded from other sites: pictures, styles and
fonts have to be in the HTML itself, and a gray box is where a picture is missing. The editor says what is not in the picture. A page
longer than 5,000 pixels is cut off there. Text that is copied from a web page still comes in as text.

“Rounded corners” cuts the corners of a picture. For a circle, as for the face of somebody, make the frame a square, choose
“Fill the frame”, and give it a “Corner radius” of half its width or more.

“Fill” under “Look” is behind the picture, “Line” is its border, and the shadow follows what can be seen of it.

In `.drawio` files a stretched picture and a crop are kept in the words of diagrams.net. “Fill the frame” is our own: there
all of the picture is seen. A picture in SVG that has no `viewBox` is stretched instead of filling the frame.

## Shapes of your own

“My shapes”, below the list of shapes, keeps what you use often. Choose something on the page, several things with the
lines between them too, and press the button with the plus sign. What is kept goes on the page like the other shapes:
press it, or drag it to its place. The menu beside it opens and downloads a library, the `.xml` file in which
diagrams.net keeps shapes as well.

The editor forgets these shapes with the page, unless the app keeps them:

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

`readLibrary` and `writeLibrary` read and write the library files in an app or a script.

## Links and data

At the end of the format panel, a shape or a line can be given a link, a tooltip and data.

- A link goes to an address, or to another page of the drawing. Only `http`, `https` and `mailto` links are opened;
  `example.com` counts as `https://example.com`. Any other link stays in the file and does nothing. While you edit, the
  button beside the link opens it. With `readOnly`, a click on the shape does, and so does Enter once it is chosen. An
  address opens in a new tab.
- Once the page has [tags](#tags), a link can also show or hide all that have one, such as the parts of a server that a
  press on it brings up. While you edit, that is an edit like any other. With `readOnly` it only changes what the one who
  looks sees, until another page is shown. In a `.drawio` file these are the actions of diagrams.net; of those that a file
  brings along, all but `flow` and `explore` work, and what is not known stays in the file.
- “Do something here…” makes a link of steps, one after the other: show, hide, set the opacity, change the look, make stand
  out for a moment, go to a place, wait, or turn the page. Each step is for everything, for a tag, or for one thing by its
  name. A step waits until the one before it has ended, or begins together with it when you say so. For “Change the look”,
  give the key that a `.drawio` file has for it, such as `fillColor`. Another press ends what still goes on, and who wants
  less motion sees each step at its end.
- A tooltip comes up while the pointer rests on the shape. Without one, the data comes up.
- Data are values with a name, such as `owner` and `Mika`. A name begins with a letter and has no spaces.

With “Fill in %name% in the text”, the data stands in the text: `Shop: %owner%` is drawn as `Shop: Mika`. A name that the
shape does not have is looked up in the containers around it. `%page%` is the name of the page, `%id%` the id of the shape,
and `%%owner%` is drawn as `%owner%`.

`drawSvg` and the download as SVG put the links that may be opened and the tooltips into the picture. Data goes there only
as a part of a text or a tooltip. In a `.drawio` file, all of it is where diagrams.net has it.

## Style rules

Rules change the look of shapes and lines by their data: a service whose `state` is `down` turns red, and turns back once
its data says otherwise. With nothing chosen, “Edit the rules…” in the format panel opens the rules of the page.

- A rule names a piece of data and a condition, such as `state` is `down`, and says which fill, line and text color what
  matches gets, and whether it is dashed or bold. `label` and `link` stand for the text and the link.
- Texts are compared without regard to capitals. “Is less than” and the like only match numbers; `50%` is not one.
- What does not have the data counts as empty, so “is not” and “is empty” match it too.
- “Colors by number” gives each number between two ends a color, along two colors or more.
- Where two rules set the same thing, the upper one wins. The first 100 rules of a page count.

The rules only change what is drawn. The look you gave a shape stays in the file, and comes back when no rule matches.
“Add a legend to the page” draws what the colors mean, as shapes that no rule changes. A legend does not follow later
changes of the rules.

A `.drawio` file has the rules where diagrams.net has them. Rules made there can change more than this window offers, such
as the width of a line or the rotation, and can ask for a tag. The window names what else they change. It is drawn too,
except for pictures, the border of a text, and an opacity of the fill, the line or the text alone, which only stay in the
file.

## Formulas

A text can have formulas in it, written as in diagrams.net. [MathJax](https://www.mathjax.org) draws them. The app installs
it and passes `mathjax` on:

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

With nothing chosen, the format panel then has “Formulas”, which turns them on for the page. MathJax is about 600 KB when
it is sent compressed, and is loaded with the first page that has them turned on. Without `formulas`, and when MathJax
cannot be loaded, they stay as they are written.

| Written as            | What it is                                                            |
| --------------------- | --------------------------------------------------------------------- |
| `\(a^2 + b^2\)`       | TeX in the line                                                       |
| `$$\frac{a}{b}$$`     | TeX on a line of its own; also between `\[` and `\]`                  |
| `` `sum_(i=1)^n i` `` | [AsciiMath](https://asciimath.org) in the line, between two backticks |

A formula has the color and the size of the text around it, and is never broken over two lines. While you write on a shape,
you see what is written. What MathJax cannot read stays as it is written too. TeX has the commands of AMS, `\ce` for
chemistry, `\cancel` and `\boldsymbol`. There is no `\newcommand`, `\href` or `\color`.

Pictures and prints from the File menu show the formulas too, as shapes that need no font. Only letters that MathJax
has no shapes for, such as Japanese ones, are in a font of the reader's. In code, pass on what `mathjax` gives:

```tsx nocheck
import { mathjax } from 'meguri/math';
import { drawSvg } from 'meguri/react';

const svg = drawSvg(diagram, { formulas: await mathjax() });
```

## Finding your way

Ctrl+F on the drawing, or “Find a text”, looks through the texts of every page, whatever their case. Enter goes to
the next one, Shift+Enter to the one before, and Esc closes the search. What is hidden or locked is not found.

The pencil in the search puts other words in their place: “Replace” in the text that is shown, before it goes on to the
next, and “Replace all” in all of them, on every page. The new words take the look of the ones that were there, and undo
brings all of them back in one step.

Ctrl+K, or “Find an action…” in the menu of the right button on an empty place, lists all that can be done now: the
buttons of the editor, the items of its menus, the shapes of the list and the parts of the format panel. Type a part of
the name, such as `front` or `png`, and press Enter. A part of the panel opens and comes into sight. It is found by what
is in it, and by other names too: `variable` finds “Styles”, and `gradient` finds “Paints over the fill”. What fits to
the chosen shapes is only there while they are chosen. On a phone, “Find an action…” is in “More tools”.

“Overview” in “More tools” of the bar shows the whole page small in the corner, with a frame around the part in sight. Press or drag in it to
move the view.

## Following the lines

In a large drawing, “Follow the lines” in “More tools” of the bar opens a window with one shape and only what the lines join it with. It
begins with the chosen shape, or else with the one that has the most lines. What leads to it stands on the left, and what
it leads to on the right, as the arrows of the lines say.

- Press another shape to go on from there, and “Back” to go back. With the keyboard, Tab chooses a shape and Enter goes
  on to it.
- The plus sign shows what is one more line away. The list beside it leaves only the lines that lead out, or in: all
  that is reached by a change, or all that a shape depends on.
- With more than 13 shapes beside one, 12 are shown, with a sign for the others. Press the sign to see them all.
- “Show on the page” closes the window and brings the shape into sight in the drawing.

A table, a class and a group count as one shape. A container is shown folded when lines lead to shapes in it. The drawing
itself is not changed, and `readOnly` has the window too. In an app without the editor, `createExplorer` of
`@meguri-dev/core` does the same.

## Charts

“Chart” among the shapes puts a chart on the page or the slide. “Chart” in the panel on the right says what it is: columns,
bars, lines or a pie.

- “Edit the numbers…” opens the table behind it. Type into the free row or column at the end to go on, or paste cells from
  a spreadsheet. A row or a column with nothing in it is left out, and a number that is missing leaves a gap.
- The text of the shape is the title of the chart: press the chart twice to write it. The size, font and color of the text
  are those of all letters in the chart.
- Columns and bars can lie on each other, and the numbers can be written where they are drawn; a pie shows parts of a
  hundred. A pie takes the first column of the table, and leaves out what is not more than 0.
- Each column of the table has a color, and in a pie each row. On slides they are those of the theme until you choose
  others.

A `.drawio` file keeps the chart, but other editors show only its title. In a [PowerPoint file](#files-for-powerpoint) it is a
chart too, whose numbers can be edited there.

## Slides

“Make slides” in the File menu or on an empty drawing opens a window for [the text of the talk](#a-talk-as-a-text).
“Begin with an empty slide” there makes the page a slide of 16 to 9. The panel on the left gets a list of all slides. An
empty drawing becomes the first slide. A drawing with something on it keeps its page, and the slides come after it.

- The plus button above the list asks for a layout: a title slide, a section, title and text, two columns, only a title,
  one sentence, or a blank slide. The new slide comes after the one that is shown, with its size and background.
- Drag a slide in the list to put it elsewhere. With the keyboard, the up and down arrows show the slide before or after,
  with Alt they move it, and Delete removes it.
- Press an empty place twice to write there. What an empty place says is only in the editor, not in pictures, on paper or
  while presenting.
- With nothing chosen, “Slide” in the panel on the right has the size (16 to 9 or 4 to 3, for all slides) and “Change the
  layout”. Another layout keeps the texts that are written, also those it has no place for.
- “Theme” has six sets of colors and fonts for all slides. The paper, the titles, the texts and the shapes that are added go
  by it, and what got another color or font by hand keeps it. The fonts are below the themes. The colors are
  [styles](#styles) of the drawing: change one there, and all slides follow.
- Things can [come up one after the other](#things-that-come-up) while the slide is shown.
- What is dragged lines up with the edges and the middle of the slide too.

A picture, a printed page and a PDF have exactly the size of the slide, and slides stay white in the dark theme. In a
`.drawio` file a slide is a page with paper of its size, and other editors show it like that.

### A talk as a text

The window begins with a talk that asks others to decide something: what is wrong, what could be done, how that would look,
and what is to be decided. Write yours over it, in Markdown.

- Three dashes on a line of their own begin the next slide. In a text without them, each heading does.
- A slide is laid out by what is on it. A heading `#` with a line or two is a title slide, `###` headings stand beside each other
  as columns, and one sentence alone is written large. Letters are as large as there is room.
- Tables become tables, and blocks of `mermaid`, `plantuml` and `sql` become shapes, all of which can be edited.
- `![](#Page-1)` shows [a page of the drawing](#a-diagram-on-a-slide). `<!-- … -->` is a note for the speaker.
- `theme: night` and `size: 4:3` between two lines of dashes at the very top choose the theme and the size.

An AI makes slides of the same text in [a file](./ai.md#slides), and there they follow the text.

### A diagram on a slide

A slide can show a page of the same drawing: with nothing chosen, press the plus button at “Show a page of this
drawing” in the panel on the right, and choose the page. It is drawn anew when that page is changed, so the plan in the talk is the plan as it is now. With it chosen, “Open
the page” in the panel leads there.

- While you present, only the slides follow each other, and the pages with the diagrams are left out.
- “Print or save as PDF…” leaves these pages out as well (“All but diagrams” at “Pages”). To hand them out too, choose “All pages” there.
- If the page is deleted, the last picture of it stays on the slide.

Tables, charts and diagrams that you add to a slide with only a title or an empty text take the free place on it, with letters
that can be read from the last row.

### Things that come up

Choose something on a slide, and say under “Coming up” in the panel how it comes: it appears, fades in, or rises. While
the slide is shown, each press brings the next turn, and the next slide follows after the last one. A step back takes the
last turn away again.

- What you choose together comes together. The arrows let a turn come earlier or later, and “Together with others” puts
  the chosen things into the turn before.
- What lies in a container or a group comes with it, and a line with the last of the shapes that it is tied to.
- With nothing chosen, the panel lists the turns of the slide. Press one to choose what comes in it.
- While you edit, in pictures and on paper, everything is there. For readers who ask their system for less motion, things
  appear at once.

### Files for PowerPoint

With slides, the File menu also has “Download PowerPoint (.pptx)”. Shapes, texts, tables, charts, pictures, links and speaker notes
stay what they are there: you can change a text, move a shape, and a line follows the shapes that it is tied to. Titles and
texts sit in the layouts of the file, and its colors and fonts are those of the theme.

- Formulas, components of a catalog and frames that cut off what sticks out become pictures, since PowerPoint has nothing
  like them. A picture of a component
  shows its frame and its name.
- A chart opens its numbers in Excel with “Edit Data”. One that is turned or drawn as if by hand becomes a picture.
- A shape or a line that PowerPoint does not know becomes a free form in the same look. Its outline can be changed, but a
  line of that kind does not follow a shape.
- Things that [come up](#things-that-come-up) do so there too. A part of a group that would come by itself is there at once.
- What flows along a line stands still, and PowerPoint takes its own fonts for those that a computer does not have, so a line of text can
  break at another word.
- A page of the drawing that is no slide comes as a slide too, made smaller where it has to be. One that [a slide
  shows](#a-diagram-on-a-slide) is only there, as a picture.

An app gets the same file from [`drawPptx`](#a-picture-without-the-editor).

## Presenting the pages

“Present the pages” in the File menu shows the page over all of the window, without the grid and the panels, and as large
as there is room. With slides, the button “Present” in the bar does the same. The button there fills the screen too, where the browser can do that.

- The right arrow, Page Down and Space go on to the next page, the left arrow, Page Up and Shift+Space back. Home and End
  go to the first and the last. Esc ends it.
- A shape with a link to a page leads there with a press. With the keyboard, Enter chooses the first
  shape and Tab the next, and Enter on the one with the link goes there.
- The wheel and two fingers still zoom, and a drag moves the drawing. The next page is shown whole again.

A page can also move by itself when it comes. With nothing chosen, add steps under “When the page opens” in the format panel:
hide everything, show one shape after the other, make one stand out or go to it, with the same steps as those of
a link. “Try it” below them presents the page, and Esc brings you back. They begin again at the end unless you take that away. Who asked the system for less motion sees them once, without the
fading. In a `.drawio` file they are the animation of the page, as diagrams.net has it, and so they are read from there.

A slide fills the screen, and what lies beside it is not seen. A click or a swipe goes on to the next one too, and so does
Enter on a slide without links. A slide cannot be moved, and the buttons go when the pointer rests.

“Speaker view” opens a window of its own with the page, the next one, your notes and the time. Leave it on your screen, put the
slides on the one that the others see, and turn the pages in either. Write the notes under “Speaker notes” in the panel on
the right, while nothing on the slide is chosen.

It shows the drawing as it was when it began, and `readOnly` has it too. In an app without the editor, `createPresenter`
of `@meguri-dev/core` does the same.

## The keyboard

Everything on the page can be reached and moved with the keyboard. Tab brings you to the drawing. The menus and the list of Ctrl+K show the keys beside what they do.

| Key                                      | What it does                                                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Enter                                    | Chooses the first shape, then writes on the one that is chosen                                                                             |
| Tab, Shift+Tab                           | The next one, the one before; after the last, on through the page                                                                          |
| Arrow keys                               | Move by one step of the grid, with Shift by 1, or as far as “Page” in the format panel says; in a frame with auto layout, change the order |
| Alt+Shift+arrow                          | Adds a shape on that side, joined with a line                                                                                              |
| Alt+Enter, Alt+Shift+Enter               | Adds a shape under the chosen one, or beside it on the same shape, as in an organization chart                                             |
| Alt+arrow                                | Chooses the nearest shape on that side                                                                                                     |
| Ctrl+arrow                               | Makes the shape wider, narrower, higher or lower by one step of the grid, with Shift by 1                                                  |
| Ctrl+R                                   | Turns the shape by a quarter; the ends of a line change places                                                                             |
| F2, or a letter                          | Writes on the chosen shape; Enter shows the points of one that was drawn with the pen                                                      |
| Ctrl+Enter, Esc                          | Ends the writing; Esc also ends a drag, and then chooses nothing                                                                           |
| Ctrl+B, Ctrl+I, Ctrl+U                   | While writing: bold, italic, underlined; Ctrl+Shift+X strikes through                                                                      |
| Alt+F10                                  | While writing: to the buttons for the letters, and Esc back to the text                                                                    |
| Delete, Backspace                        | Takes away what is chosen, with the lines that end there                                                                                   |
| Ctrl+Z, Ctrl+Shift+Z                     | Undo, redo                                                                                                                                 |
| Ctrl+C, Ctrl+X, Ctrl+V                   | Copy, cut, paste                                                                                                                           |
| Ctrl+D, Ctrl+A                           | Duplicate, choose everything. Right after a copy was moved, Ctrl+D puts the next one as far on                                             |
| Ctrl+Alt+C, Ctrl+Alt+V                   | Copy the look of what is chosen, paste it on others                                                                                        |
| Shift+F10, the menu key                  | The menu of what is chosen                                                                                                                 |
| Ctrl+Shift+A                             | Selects the others: what lies beside the chosen things and is not chosen                                                                   |
| Ctrl+Alt+A                               | Selects the same part of the other frames and variants too                                                                                 |
| Ctrl+Shift+F, Ctrl+Shift+B               | To the front, to the back                                                                                                                  |
| Ctrl+], Ctrl+[                           | One step to the front, one step to the back                                                                                                |
| Alt+A, Alt+H, Alt+D                      | Lines up the chosen shapes at the left, the center, the right                                                                              |
| Alt+W, Alt+V, Alt+S                      | Lines them up at the top, the middle, the bottom                                                                                           |
| Alt+Shift+H, Alt+Shift+V                 | The same gaps from side to side, from top to bottom                                                                                        |
| Ctrl+G, Ctrl+Shift+U                     | Group, ungroup                                                                                                                             |
| Ctrl+Shift+Y                             | Makes what is chosen as large as its text                                                                                                  |
| Shift+A                                  | Puts a frame with auto layout around what is chosen                                                                                        |
| Shift+Enter                              | Chooses the frame, the container or the group that the chosen shape lies in                                                                |
| Ctrl+Alt+K, Ctrl+Alt+B                   | Make a component, detach a copy or end a component                                                                                         |
| Ctrl+L                                   | Locks what is chosen                                                                                                                       |
| Ctrl+F                                   | Finds a text                                                                                                                               |
| Ctrl+K                                   | Finds an action by its name                                                                                                                |
| Shift+1                                  | Shows everything                                                                                                                           |
| Ctrl+\                                   | Hides the bar and the panels, or shows them again                                                                                          |
| Shift+2                                  | Shows what is chosen                                                                                                                       |
| Ctrl++, Ctrl+-, Ctrl+0                   | Larger, smaller, and as large as it is                                                                                                     |
| Shift+R                                  | With nothing chosen: shows the rulers and the guide lines, or hides them                                                                   |
| Shift+O                                  | With nothing chosen: shows only the outlines, or everything again                                                                          |
| V, H, L, P, Shift+P, Shift+E, Shift+B, Q | With nothing chosen: the tool to choose, to move the drawing, for lines, the pen, freehand, the eraser, the bucket, the lasso              |
| F                                        | With nothing chosen: draws a frame, such as a screen. The format panel then offers sizes of phones and more                                |
| R, O, T                                  | With nothing chosen: draws a rectangle, an ellipse or a text. Drag from corner to corner, with Shift as wide as high, or press once        |

On a Mac, ⌘ is used in place of Ctrl. The keys with Ctrl also work while a button of the editor has the focus. An
input method for Japanese or Chinese also takes the first letter: while one thing is chosen, an unseen field in the
drawing has the focus. An app that asks whether the drawing has the focus should use `contains` with
`document.activeElement`. On a touch screen no field waits until a real key was pressed, so that the keyboard stays closed; tap a shape twice to write.
Copies go through the clipboard as the text of a `.drawio` file.

What you paste goes into the screen or the container that is chosen, to the place that it had in its own one; in an auto
layout it comes last. So a button of one screen is soon on the next, at the same place. A copied screen stands beside the
others.

A screen reader reads what is chosen, with its text and its place among the others.

## Point an AI to a part

Choose what you mean and press Ctrl+Shift+C, or “Copy “here” for the AI” in the menu of the right button. Paste it into the
chat of Claude Code or Codex, and write what you want of it. The ids are those in the file, so the AI finds the place:

```text
docs/login.megu, page "Login" id=p1
- rectangle "Send" id=send
- line "ok" id=l1: from rectangle "Send" id=send to rectangle "Home" id=home
```

With nothing chosen it is the page. In a file of Mermaid, SQL or Markdown there are no ids, so it says what the text calls the part: `key=users/id`. While you type a text in the drawing, it says which words of it are marked. Give the
editor the way to the file with `file`. In code, `pointTo` of `@meguri-dev/core` makes the same text, and `openComments` lists
the comments that are not settled.

## Comments

With `author`, the name of who is here, people can say what they think of a place in the drawing. “Comments” in the bar
shows what was said about the page, with a numbered sign for each on the drawing. Press one in the list, and the drawing moves
to where its sign is seen. “Add a comment” puts one on the chosen
shape, or on the place that is pressed next; one on a shape moves with it. Where nothing was said yet, “Comments” begins one
at once. A comment can be answered, settled and opened
again, and who wrote it can edit and delete it, a reply too. Ctrl+Enter sends what was written.

A sign can be dragged to another place or another shape, or moved with the arrow keys once it has the focus. “Find in the
comments” looks in the texts, the replies and the names; “By” lists those that one person wrote or answered, and “On all pages”
also those of the other pages, where a press goes to the page. The signs on the drawing go with the list.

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

With `readOnly`, as here, only the comments can be changed. They are saved in the file, in each of its forms, and come
with the diagram in `onChange`; a picture or a print does not have them. Undo leaves them alone.

The editor takes the name as it is, and a file can be changed by whoever has it. Where it matters who said something,
let your server check what is saved. Two people who write at the same time each have a file of their own: the editor
does not put them together.

“Copy the open ones for the AI” copies all comments that are not settled, with the ids of what they are on. Paste them into the
chat of Claude Code or Codex to have them worked off.

Once you have written something, the arrow beside “Send” can send it as the decision or as an objection. A decision settles the
comment, and with “Show settled ones” it stands right below the question, so that the reasons are still there later.

Without `author`, the comments of a file can be read.

## Measures and CSS

“Measures and CSS” in “More tools” of the bar opens a panel for whoever reviews or builds what was drawn. It is there with
`readOnly` too, as a button.

- The panel has the place and the size of the chosen shape, and its place in the container that it lies in.
- Hold Alt and point at another shape to see on the drawing how far it is from the chosen one. For a shape in another one,
  that is the way to each edge.
- Choose two shapes to read the distance in the panel, also without a mouse.
- “Copy CSS” takes along the size, the colors, the border and the text. Auto layout is written as `flex`, a shape in
  another container has the sides that it is held to, and a color or a text with a style has the name of that style beside it.
- “Colors” writes the colors of the CSS as `#1f5fbf`, `rgb()`, `hsl()` or `oklch()`.

The CSS is a beginning for the code, and not a copy of the drawing: a border is drawn on the edge of a shape here, and
within it in CSS. A shape that is no box, such as a rhombus, says so in its first line; take that along as an SVG.

### Notes for whoever builds it

Who draws can leave word in the same panel. All of it is saved in the file, and no picture has it.

- “Ready to build” puts a sign on the corner of the chosen shapes. While nothing is chosen, the panel lists those that are ready on
  the page, and a press goes to one.
- “Note” is a text about the shape. A shape with one has a sign on its corner, and a press on the sign opens it, also where the
  drawing is only looked at. While the panel is open, all notes stand beside their shapes. The same text is under “Link and data”
  in the format panel. A note can also show some of the look, such as the size or
  the fill, which then goes along with each change.
- With two shapes chosen, “Keep on the drawing” leaves the distance between them there. It is always the one of now.

### What has changed

“Compare with a file…” takes an earlier file of the drawing, and lists what is new, gone or changed since then, on all pages.
A press goes to a shape and shows the lines of its CSS that are not the same. What is new and what has changed stands out on the
drawing. The file is only read, and the drawing stays as it is.
Press “Put back” at a change in the list to make that one thing what it was before, with the lines and the things in it that it cannot be without.

A [table of a database](#tables-of-a-database) is one item, with its columns below it: which are new or gone, and how the others were and are now. A line between
tables says which column refers to which. A table or a column that has another id in the file, as when a program wrote it anew, is known by its name.

In a file of Markdown or MDX, “Text” shows what is new, gone or changed right in the text, each with the words as they were and as they are, and a button
that puts it back. The arrow in the bar goes to the next one. “Diagram” shows what changed in the drawings.

An app that keeps earlier states of a drawing gives one of them with the prop `earlier`. The panel is then open with the list, and
there is no file to choose. The [app](./app.md#earlier-states) shows its history this way.

## To look at only

`readOnly` leaves the zoom, the overview, the search, the window that follows the lines, the pages, the button that stops the flow, the [measures and the CSS](#measures-and-css) and the downloads, and takes
the rest away.

```tsx file=src/Shown.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Shown({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Sign-in flow" diagram={diagram} readOnly />;
}
```

To only show a drawing, without moving about in it, [`DiagramView`](workflow.md#how-far-it-is) is much lighter.

## A picture without the editor

`drawSvg` gives a page as the text of an SVG file. It also runs on a server, where the widths of texts are
estimated, since there are no fonts to measure; `measure` takes a function of your own.

```ts file=picture.ts
import { drawSvg, readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('plan.megu'));
await Bun.write('plan.svg', drawSvg(drawing, { page: 0, margin: 20 }));
```

`drawPng` gives a page as a PNG file (a `Blob`), with two pixels for each one of the drawing; `scale` changes that. In
a browser it needs nothing else. With `embed: true`, both `drawSvg` and `drawPng` put the drawing into the picture, for a `.drawio.svg`
or a `.drawio.png`. `only` takes the ids of the things to draw, with all that lies in them; `embed` still puts all of the
drawing into the file.

With `time`, `drawSvg` and `drawPng` draw the page as it is that many milliseconds after its
[motions](#shapes-that-move-by-themselves) began. `area` (`{ x, y, width, height }`) says which part of the page is seen, so
that several such pictures have the same frame.

`drawPicture(diagram, 'jpeg')` and `drawPicture(diagram, 'webp')` give the other kinds of pictures, with a `quality` from 0
to 1, and `drawGif(diagram)` one in which the lines flow and the shapes move. `drawVideo(diagram, 'mp4')` makes a video of the same, as does `'webm'`, where `await videoKinds()` has that kind. These take a browser. `drawHtml(diagram, { title, lang })`
gives all pages as the text of an HTML file, anywhere. The drawing itself is in it too, unless you say `embed: false`. `drawReact(diagram, { page, name })` gives a page as the code of a React component. With `grid: true`, all of them draw the grid of the page as well.

`await buildSite(diagram, { page, title, lang })` gives the screens of a page as `html`, `css`, `js` and `pictures`, or
`undefined` for a page without screens. `siteFiles(site)` makes files of them, for `archiveOf` or to be written side by side, and `siteInOne(site)` one
text of HTML.

`drawExports(diagram)` gives the pictures that shapes are exported as, each with a `name` and a `file` (a `Blob`), and
`archiveOf(files)` makes a ZIP archive of them. With `only`, it draws those of the shapes with these ids. PNG files need a
browser or a `painter` here too.

`drawPptx(diagram)` gives all pages as a `.pptx` file (a `Blob`) for PowerPoint. Some things in it are
[pictures](#files-for-powerpoint), so a drawing with these needs a browser or a `painter`. `names` takes the words for the layouts and for their empty places.

### PNG files in Bun

Where there is no browser, [resvg](https://github.com/thx/resvg-js) draws the PNG file: install it with
`bun add @resvg/resvg-js`, and give it to `drawPng` or `drawExports` as `painter`. It also works in Node.js.

```ts file=pictureInBun.ts
import { drawPng, readDiagram } from 'meguri/react';
import { resvg } from 'meguri/resvg';

const drawing = await readDiagram(Bun.file('plan.megu'));
const painter = await resvg();
await Bun.write('plan.png', await drawPng(drawing, { painter }));
```

It writes with the fonts of the computer. A server often has none for Japanese or Chinese: install one there, or name the
files with `resvg({ fontFiles: ['NotoSansJP.ttf'] })`. Emoji in color are left out. The widths of texts are estimated as
in `drawSvg`, so a line can break at another word than in the editor.

## Size, words and theme

The editor is 640 pixels high unless `className` gives it another height. Below a width of 720 pixels the list of
shapes and the format panel lie over the drawing, and are closed at first. Below 1040 pixels the zoom and the search
go under “More tools” as well, so that the bar keeps to one line.

The colors follow `UiProvider` too, such as its `tokens={{ accent: '#5b5bd6' }}`. Text and buttons in the editor are smaller than
those of Najimu around it, so that the drawing keeps the room, and `fontSize` and `controlHeight` do not change them.

The words follow `UiProvider`: English, Japanese or Chinese. `locale` sets the language for one editor, and
`words` replaces single words: `words={{ save: 'Publish' }}`.

An app gets the words in all three languages. With the condition `meguri-one-language` in your bundler, a page loads only
those in the first language of the browser that there are words for, else in English. That is about 40 KB less, compressed:

```ts nocheck
// vite.config.ts
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  resolve: { conditions: ['meguri-one-language', ...defaultClientConditions] },
});
```

With `Bun.build` it is `conditions: ['meguri-one-language']`. It is for an app that runs only in the browser and follows its
language: `locale` and `UiProvider` then change the words of the editor no more. The bundle needs a browser with `await` at the top of a script, as all have since 2021.

In the dark theme the paper is dark too, and each color of the drawing gets one that stands out from it about as much as
before: white fills become dark, black lines light, and a blue stays a blue. The file keeps its colors, and so do the color
fields in the format panel. Where a [color style](#styles) or a `.drawio` file has a dark color of its own, that one is used. A page whose background
is dark by itself looks the same in both themes, and pictures are not changed.

With nothing chosen, the format panel has “White paper in the dark theme”, which shows the drawing as it is in the light
one. `paper="white"` does the same from the app. Downloads and prints are always on white; for a picture on a dark page, use
`drawSvg(diagram, { theme: 'dark' })` or the same with `drawPng`. For an SVG that you put into the HTML of a page, `theme: 'auto'` follows the theme of that page. For a file by itself, `theme: 'reader'` follows the screen of whoever opens it.

## Large drawings

From 300 shapes and lines on, only those in and around the part in sight are put on the page. The others follow as
the view comes near them. The overview, the search and the saved files always have everything. In a test of your own,
bring a shape into sight before you look for its element.

The graphics card paints the shapes and lines, through WebGL 2 and a program of about 220 KB that is loaded when it is
needed. That helps most when thousands of things are in sight at once. The drawing looks the same, but letters may stand
up to half a dot elsewhere. Until the program is there, and wherever it cannot run, the browser draws the shapes as SVG,
as it does for prints and for downloads. Where there is no real graphics card, the browser does so too, unless
thousands of things are in sight.

The elements of the shapes stay on the page, unseen, for the pointer. Of a drawing with 300 or more shapes and lines,
only those around the pointer are there: in a test of your own, move the pointer onto a shape before you look for its
element.

## With a Content-Security-Policy

This is what a page with a Content-Security-Policy has to allow:

```text
script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:
```

Add the addresses of what your drawings show from elsewhere: pictures to `img-src`, and pages in shapes to `frame-src`.

The editor also works where less is allowed. The files stay as they are, and only this is missing:

| Not allowed                      | What is missing                                                                                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'wasm-unsafe-eval'`             | The browser draws the shapes as SVG, which is slower with thousands of them in sight. Lines go around their own two shapes only. “Groups by their lines” is not among the ways to arrange |
| `'unsafe-inline'` in `style-src` | Prints do not have the size of their sheets                                                                                                                                               |
| `data:` and `blob:` in `img-src` | Previews, PNG downloads, and pictures that are in the file                                                                                                                                |
| `data:` in `font-src`            | The letters of the editor's own buttons are those of the system                                                                                                                           |

A browser that cannot start WebAssembly is like the first row. The two programs in WebAssembly are part of the script:
there is no file to put anywhere.

## On a server

The styles come with the editor when a bundler builds the app. A page without a build links
`meguri/styles.css` after `@najimu/ui/styles.css`.

## Not here yet

Working on a drawing together.

## Props

<!-- props -->

| Prop                  | Type                                                                | What it is                                                                                                                                                                                                                                                            |
| --------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label` \*            | `string`                                                            | What the drawing is, in a few words: the name of the editor for screen readers.                                                                                                                                                                                       |
| `diagram`             | `Diagram`                                                           | The drawing, as `readDiagram` or `newDiagram` gives it. Another one than the editor passed to `onChange` last is opened anew, without a way back to the one before.                                                                                                   |
| `follows`             | `boolean`                                                           | The `diagram` of now is the one before, changed by somebody else, such as an AI that wrote the file. The page, the zoom and what is chosen stay, and undo takes the change back.                                                                                      |
| `tableRow`            | `number`                                                            | The row that is chosen first where the page is a table, such as one that was looked for: from 0, the names of the columns count too.                                                                                                                                  |
| `defaultDiagram`      | `Diagram`                                                           | The drawing to begin with, when the editor keeps it itself.                                                                                                                                                                                                           |
| `onChange`            | `(diagram: Diagram) => void`                                        | An edit was made: once for each step that can be undone, not while something is dragged.                                                                                                                                                                              |
| `onSave`              | `(diagram: Diagram) => void`                                        | Ctrl+S or ⌘S on the drawing, and “Save” in the menu. Left out, there is no such item, and the key is the browser's.                                                                                                                                                   |
| `onOpen`              | `() => void`                                                        | “Open” in the menu, when the app has a way of its own to choose a file. Left out, a file from the device is opened.                                                                                                                                                   |
| `fileItems`           | `readonly FileItem[]`                                               | What the app does with the file besides, such as “New” or “Save as”: more items for the File menu, after “Open” and “Save”.                                                                                                                                           |
| `barStart`            | `ReactNode`                                                         | Parts of the app at the start of the bar, such as the name of the drawing, so that there is only one bar above it. On a phone they have a line of their own.                                                                                                          |
| `barEnd`              | `ReactNode`                                                         | Parts of the app at the end of the bar, such as a button that shares the drawing.                                                                                                                                                                                     |
| `ownShapes`           | `readonly OwnShape[]`                                               | The shapes of the reader's own below the list of shapes, when the app keeps them.                                                                                                                                                                                     |
| `defaultOwnShapes`    | `readonly OwnShape[]`                                               | The reader's own shapes to begin with, when the editor keeps them itself.                                                                                                                                                                                             |
| `onOwnShapesChange`   | `(shapes: readonly OwnShape[]) => void`                             | A shape was kept, or taken out of them.                                                                                                                                                                                                                               |
| `kits`                | `readonly KitSource[]`                                              | Kits of the app: drawings whose components and styles can be used in this one. Those that are used are kept in the file; when the app gives another version, the reader is offered an update. Keep the `id` of a kit the same in all versions.                        |
| `iconSets`            | `readonly IconSet[]`                                                | Pictures that somebody else drew, such as the logos of a cloud, with frames that go around them and drawings to begin with. They stand below the shapes, and “Find a shape” finds them. Each set is read when the reader first opens it or looks for something.       |
| `defaultOpenShapes`   | `readonly string[]`                                                 | The kinds that are open in the list of shapes to begin with, as `onOpenShapesChange` told them. `general` when it is left out.                                                                                                                                        |
| `onOpenShapesChange`  | `(names: readonly string[]) => void`                                | A kind was opened or closed in the list of shapes: the names of all that are open now, for an app that keeps them.                                                                                                                                                    |
| `workflow`            | `WorkflowOptions`                                                   | Workflows of the app, such as an approval: the list has only its steps in place of the shapes, and the panel what the app asks of the chosen one. `workflowOf` reads the drawing as data.                                                                             |
| `formulas`            | `() => Promise<Formulas>`                                           | What draws the formulas in the texts: `mathjax` from `meguri/math`. It is loaded with the first page that has formulas. Left out, they stay as they are written.                                                                                                      |
| `screens`             | `Screens`                                                           | Real screens in the drawing: makes what a shape shows whose data has a `screen`, such as an `<iframe>` of that page. A double click or Enter lets the reader use it, and a press beside it ends that. The name comes from the file: look it up in a list of your own. |
| `screenList`          | `readonly ScreenChoice[]`                                           | The screens to choose from, for a field in the panel: the names that `screens` knows. Left out, the name of a screen is written into the data of the shape.                                                                                                           |
| `catalogs`            | `readonly Catalog[]`                                                | Catalogs of components that the app has opened with `openCatalog`, such as the one of its own design system. Their parts are listed with the shapes, are shown in the drawing as they really are, and take other props in the panel.                                  |
| `catalogUrls`         | `readonly string[]`                                                 | Addresses of more catalogs, which the reader opens and closes, when the app keeps them. With this or `defaultCatalogUrls` there is a field for an address; left out, only the `catalogs` of the app are there. The code of a catalog runs in a closed frame.          |
| `defaultCatalogUrls`  | `readonly string[]`                                                 | Addresses of the catalogs to begin with, when the editor keeps them itself: `[]` for none yet.                                                                                                                                                                        |
| `onCatalogUrlsChange` | `(urls: readonly string[]) => void`                                 | The reader opened a catalog, or closed one.                                                                                                                                                                                                                           |
| `onCatalogFiles`      | `(files: CatalogFiles) => Promise<CatalogCopyProblem \| undefined>` | The reader chose a folder or a ZIP archive with a catalog on this computer. The app opens it with `copyOf` and `openCopy`, keeps it, and passes it in `catalogs`. It gives back what went wrong. Left out, there are no buttons for that.                             |
| `onCatalogRemove`     | `(address: string) => void`                                         | The reader no longer wants a catalog that came from this computer.                                                                                                                                                                                                    |
| `scenario`            | `string`                                                            | The id of one of the `scenarios` of a flow, which stands out: what it does not pass is drawn faintly. The drawing stays as it is. Left out, all look the same.                                                                                                        |
| `author`              | `string`                                                            | The name of who is here, for the comments that they write. With it, comments can be written, also with `readOnly`; left out, those in the file are only read. They come with the diagram in `onChange`.                                                               |
| `file`                | `string`                                                            | The file that the drawing is in, best with the way to it: `docs/login.megu`. It stands in what “Copy “here” for the AI” copies, so that the AI knows where to look.                                                                                                   |
| `documentFolder`      | `DocumentFolder`                                                    | The folder that documents of the drawing are saved in, and renewed in later without choosing them. Left out, they are downloads.                                                                                                                                      |
| `name`                | `string`                                                            | The name of the files that are downloaded, without the end such as `.drawio`.                                                                                                                                                                                         |
| `earlier`             | `Diagram`                                                           | An earlier state of the drawing, such as one of a history that the app keeps. What is new, gone or changed since then is listed in the panel, and what is new or changed is marked in the drawing.                                                                    |
| `readOnly`            | `boolean`                                                           | To look at: it can be moved, zoomed and downloaded, not changed.                                                                                                                                                                                                      |
| `paper`               | `"theme" \| "white"`                                                | What the drawing is on in the dark theme: `theme` for dark paper and colors that suit it, `white` for white paper and the colors of the file.                                                                                                                         |
| `locale`              | `string`                                                            | A locale for the words, such as `ja`. Left out, that of `UiProvider`, then of the page.                                                                                                                                                                               |
| `words`               | `DiagramOwnWords`                                                   | Words of your own in place of ours: `{ save: 'Publish' }`.                                                                                                                                                                                                            |
| `className`           | `string`                                                            | For its place on the page, such as the height.                                                                                                                                                                                                                        |

<!-- /props -->
