# Drawings in code

Reading, making and drawing diagrams without the editor. All of this also runs on a server and in scripts of Bun or Node.js, except where it says that it takes a browser.

The functions can be imported from two packages.

| Package                     | When to take it                                                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `meguri/react` or `/preact` | The app has the editor too. Most functions of this page are there                                                             |
| `@meguri-dev/core`          | You need neither the editor nor React. All functions of this page are there. Install it with `bun add @meguri-dev/core@alpha` |

Only `@meguri-dev/core` has `buildSite`, `siteFiles`, `siteInOne`, `drawExports`, `drawPptx` and the [parts of the editor](#parts-of-the-editor-by-themselves).

## Reading and writing files

- **Read**: `await readDiagram(file)` takes a text or a `Blob`. What cannot be read gives a `DiagramError`, as said in [the guide to the editor](editor.md#what-can-be-read-and-what-cannot).
- **Write**: `writeDiagram(diagram)` gives the text of a file in the form that was opened. `writeDiagram(diagram, 'drawio')` takes another form.
- **Which form it is in**: `formatOf(diagram)` gives a name from the table below.
- **The name and the type of a file**: `DIAGRAM_FILES` has the end of the name and the type for each form.
- **Let somebody choose a file**: `OPENED_FILES` has all that `readDiagram` can open, as `showOpenFilePicker` takes it.

| Form       | File                                                                    |
| ---------- | ----------------------------------------------------------------------- |
| `'json'`   | `.megu`, the form of our own. Most files of other kinds become this one |
| `'drawio'` | `.drawio`                                                               |
| `'flow'`   | `.flow.json`, a flow of screens                                         |
| `'md'`     | Markdown with diagrams of Mermaid                                       |
| `'csv'`    | `.csv`, a table                                                         |

## A picture without the editor

| What you get                     | Function                                    | Without a browser                                                                     |
| -------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------- |
| SVG                              | `drawSvg(diagram)`                          | Yes                                                                                   |
| PNG                              | `drawPng(diagram)`                          | Yes, [with a `painter`](#png-files-in-bun)                                            |
| JPEG, WebP                       | `drawPicture(diagram, 'jpeg')`, `'webp'`    | No                                                                                    |
| A GIF that moves                 | `drawGif(diagram)`                          | No                                                                                    |
| A video                          | `drawVideo(diagram, 'mp4')`, `'webm'`       | No                                                                                    |
| HTML to look at                  | `drawHtml(diagram, { title, lang })`        | Yes                                                                                   |
| The code of a React component    | `drawReact(diagram, { page, name })`        | Yes                                                                                   |
| Screens as HTML, CSS and JS      | `buildSite(diagram, { page, title, lang })` | Yes                                                                                   |
| The pictures that shapes ask for | `drawExports(diagram)`                      | PNG files need a `painter`                                                            |
| A `.pptx` file for PowerPoint    | `drawPptx(diagram)`                         | Needs a `painter` where [something becomes a picture](slides.md#files-for-powerpoint) |

### SVG and PNG

`drawSvg` gives the text of an SVG file, and `drawPng` a PNG file (a `Blob`).

```ts file=picture.ts
import { drawSvg, readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('plan.megu'));
await Bun.write('plan.svg', drawSvg(drawing, { page: 0, margin: 20 }));
```

Both take these options. Only `drawPng` has `scale`.

| Option    | What it says                                                                                                                            |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `page`    | Which page, from 0. Left out, the first                                                                                                 |
| `only`    | The ids of the things to draw, with all that lies in them                                                                               |
| `area`    | Which part of the page is seen (`{ x, y, width, height }`), so that several pictures have the same frame                                |
| `margin`  | The space around the drawing. Left out, 10, and none around a slide                                                                     |
| `grid`    | With `true`, the grid of the page is drawn too                                                                                          |
| `embed`   | With `true`, the drawing is in the picture too: all of it, also with `only`. A `.drawio.svg` or `.drawio.png` can be edited again later |
| `theme`   | `'dark'` has the colors for a dark page                                                                                                 |
| `time`    | Draws the page as it is that many milliseconds after its [motions](looks.md#shapes-that-move-by-themselves) began                       |
| `scale`   | How many pixels stand for one of the drawing. Left out, 2                                                                               |
| `measure` | A function that measures texts. Without a browser their widths are estimated: give one where they have to be exact                      |

The `theme` of `drawSvg` can also follow the place where the picture is seen.

- **`'auto'`**: for an SVG that you put into the HTML of a page. It follows the theme of that page.
- **`'reader'`**: for a file by itself. It follows the screen of whoever opens it.

### PNG files in Bun

Where there is no browser, [resvg](https://github.com/thx/resvg-js) draws the PNG file. Install it with `bun add @resvg/resvg-js`, and give it as `painter`. It also works in Node.js.

```ts file=pictureInBun.ts
import { drawPng, readDiagram } from 'meguri/react';
import { resvg } from 'meguri/resvg';

const drawing = await readDiagram(Bun.file('plan.megu'));
const painter = await resvg();
await Bun.write('plan.png', await drawPng(drawing, { painter }));
```

- **The fonts**: are those of the computer. A server often has none for Japanese or Chinese: install one there, or name the files with `resvg({ fontFiles: ['NotoSansJP.ttf'] })`.
- **What is left out**: emoji in color.
- **Where lines break**: can be at another word than in the editor, as the widths of texts are estimated.

### Other pictures and videos

- **JPEG and WebP**: `quality` goes from 0 to 1.
- **GIF and videos**: the lines flow, and the shapes move.
- **Which videos there are**: differs between browsers. `await videoKinds()` tells.

### HTML and the code for React

- **`drawHtml`**: gives all pages as the text of one HTML file. The drawing itself is in it too, unless you say `embed: false`.
- **`drawReact`**: gives a page as the code of a React component.

### Screens as HTML, CSS and JS

`buildSite` gives the screens of a page as `html`, `css`, `js`, `pictures` and `fonts`. It gives `undefined` when nothing can be a screen, such as on an empty page or one that has only tables of a database.

```ts file=site.ts
import { buildSite, siteFiles } from '@meguri-dev/core';
import { readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('screens.megu'));
const site = await buildSite(drawing, { page: 0, title: 'Sign in', lang: 'en' });
if (site !== undefined)
  await Promise.all(siteFiles(site).map(({ name, file }) => Bun.write(`site/${name}`, file)));
```

- **As files**: `siteFiles(site)` makes a list of them, each with a `name` and a `file`.
- **As one text of HTML**: `siteInOne(site)`.

### Exports of shapes, and PowerPoint

- **`drawExports`**: gives the pictures that shapes are exported as, each with a `name` and a `file` (a `Blob`). With `only`, it draws those of the shapes with these ids.
- **`archiveOf(files)`**: makes a ZIP archive of what `drawExports` or `siteFiles` gave.
- **`drawPptx`**: gives all pages as a `.pptx` file (a `Blob`). `names` takes the words for the layouts and for their empty places.
- **`drawXlsx`**: gives a table of texts as an `.xlsx` file (a `Blob`), with the names of its columns kept in sight. None of the texts is taken for a formula.

### Formulas in pictures

Give what `mathjax` gives as `formulas`. [MathJax has to be installed](editor.md#mathjax). Only pages with “Formulas” turned on have formulas.

```ts file=formulas.ts
import { mathjax } from 'meguri/math';
import { drawSvg, type Diagram } from 'meguri/react';

export const withFormulas = async (diagram: Diagram): Promise<string> =>
  drawSvg(diagram, { formulas: await mathjax() });
```

## Making a drawing from a text

`diagramFromText` makes a new drawing of [a text in Mermaid, SQL and more](text.md#texts-that-can-be-read). When it cannot be read, the `DiagramError` has the number of the line in `line`.

```ts file=fromText.ts
import { diagramFromText, writeDiagram } from 'meguri/react';

const diagram = diagramFromText('flowchart LR\n  A[Order] --> B{Paid?}');
await Bun.write('order.megu', writeDiagram(diagram));
```

### Keeping a drawing and its text together

A drawing with one such text goes back into it, and follows it when the text was changed somewhere else.

```ts file=told.ts
import { readDiagram, withTold, writeTold, type Diagram } from 'meguri/react';

export const open = (sql: string): Promise<Diagram> => readDiagram(sql, { name: 'shop.sql' });
/** The text again, after the drawing was changed. */
export const textOf = (diagram: Diagram): string => writeTold(diagram);
/** The drawing again, after the text was changed somewhere else. */
export const follow = (diagram: Diagram, sql: string): Diagram => withTold(diagram, sql);
```

- **`writeTold`**: gives the same text, with only what was changed in the drawing.
- **`withTold`**: brings the drawing up to the text. What is still there keeps its place and its look.
- **When both throw a `DiagramError`**: the drawing has not exactly one text of a kind that can be written. PlantUML is only read.

### A page as Mermaid

`writeMermaid(diagram, { page: 0 })` gives the text of a page. It throws a `DiagramError` when nothing on the page can be told in Mermaid.

### Files of Markdown and Excel

- **Read as Markdown**: `readDiagram(text, { name: 'plan.md' })` goes by the name. Without one, the diagrams of Mermaid in the text decide.
- **Write Markdown**: `writeDiagram(diagram)` gives the whole file again.
- **Diagrams in it that could not be read**: are in `diagram.markdown.unread`.
- **What was not taken over from Excel**: is in `diagram.unread`.

## Tables of a database in code

### Writing SQL

`writeSql` writes the tables of a page as `CREATE TABLE`. `dialect` is `'postgres'`, `'mysql'` or `'sqlite'`; left out, it is `'postgres'`. It throws a `DiagramError` when there is no table on the page.

```ts file=sql.ts
import { diagramFromText, writeSql } from 'meguri/react';

const diagram = diagramFromText('CREATE TABLE users (id bigint PRIMARY KEY, mail text NOT NULL)');
await Bun.write('users.sql', writeSql(diagram, { page: 0, dialect: 'mysql' }));
```

### SQL for what changed

`writeSqlChanges` writes only what changed between two states of a drawing, as a migration for PostgreSQL.

```ts file=sql-changes.ts
import { writeSqlChanges, type Diagram } from 'meguri/react';

export const migrationOf = (before: Diagram, after: Diagram) => ({
  up: writeSqlChanges(before, after),
  down: writeSqlChanges(after, before),
});
```

- **Another name**: tables and columns are known by their ids, so they are renamed and keep their rows.
- **When it fails midway**: all of it is in one transaction, so the database stays as it was.
- **Statements that move data**: a comment marks the place for your own. The new columns are there by then, and the old ones still too, under their old name or with `__gone` behind it.
- **The names of the keys**: have to be those that PostgreSQL gives them, as they are after `writeSql`.

### The tables as data

`databaseOf` gives the tables of a page as data, such as for an app that makes its forms from them.

```ts file=tables.ts
import { databaseOf, type Diagram } from 'meguri/react';

export const listOf = (diagram: Diagram): string[] =>
  databaseOf(diagram).tables.map(
    ({ name, columns }) => `${name}: ${columns.map((column) => column.name).join(', ')}`,
  );
```

- **A table**: has its `name`, `note` and `columns`.
- **What refers to what**: which columns refer to which is in `references`.
- **The ids**: of tables and columns stay the same when they are renamed.

### Changing tables without the editor

`changeTables` gives a new drawing with other tables, such as from a list of them in your app. Tables and columns are named by the ids that `databaseOf` gives. New tables get a free place.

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

## Parts of the editor by themselves

These are in `@meguri-dev/core`, and need neither the editor nor a framework. The [README of the package](https://github.com/aozame-io/meguri/tree/main/packages/core) has examples.

- **`createStage`**: puts a drawing on the page, to move about in it and zoom
- **`createExplorer`**: [follows the lines](lines.md#following-the-lines)
- **`createPresenter`**: [presents the pages](slides.md#presenting-the-pages)
- **`createPlayer`**: [tries the screens](screens.md). It needs the whole `diagram` for components that lie on another page
- **`pointTo`**: makes the text that [points an AI to a part](ai.md#point-an-ai-to-a-part)
- **`openComments`**: lists the comments that are not settled, as a text

## Names in a file

These are the names of some looks in the style of a `.drawio` file. Most are those of draw.io.

| What it is             | Names                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Kinds of lines         | `edgeStyle=entityRelationEdgeStyle`, `shape=pipe`, `sourcePerimeterSpacing`                                              |
| Bundled lines          | `ties`, `tieSpacing`                                                                                                     |
| Where lines cross      | `jumpStyle`, `jumpSize`                                                                                                  |
| The form of a shape    | `size`, `perimeterSpacing`, `glass`, `double`                                                                            |
| The radius of a corner | `absoluteArcSize` with `arcSize`                                                                                         |
| Shadows                | `shadowColor`, `shadowOpacity`, `shadowOffsetX`, `shadowOffsetY`, `shadowBlur`                                           |
| Fonts from an address  | `fontSource`                                                                                                             |
| Paints over the fill   | `meguriPaints`. It is our own: draw.io shows only the fill below. In the values of a drawing, it is `paints` of a `look` |
