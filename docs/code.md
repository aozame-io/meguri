# Drawings in code

Reading, making and drawing diagrams without the editor. All of this also runs on a server, except where it says that it takes a browser.

`formatOf` says which form a drawing is in (`'json'`, `'drawio'` or `'flow'`), and `writeDiagram` takes one as its second
argument: `writeDiagram(diagram, 'drawio')`. `DIAGRAM_FILES` has the end of the name and the type of the files in each
form, and `OPENED_FILES` all that `readDiagram` can open, as `showOpenFilePicker` takes it. “Download as a file” in the File menu has both.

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
[motions](looks.md#shapes-that-move-by-themselves) began. `area` (`{ x, y, width, height }`) says which part of the page is seen, so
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
[pictures](slides.md#files-for-powerpoint), so a drawing with these needs a browser or a `painter`. `names` takes the words for the layouts and for their empty places.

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

## Making a drawing from a text

In code, `diagramFromText` makes a new drawing. It works on a server too, and throws a `DiagramError` with the number of
the line in `line`:

```tsx nocheck
import { diagramFromText, drawSvg } from 'meguri/react';

const diagram = diagramFromText('flowchart LR\n  A[Order] --> B{Paid?}');
const svg = drawSvg(diagram);
```

In code, a drawing with one such text goes back into it, and follows it when the text was changed somewhere else:

```ts nocheck
import { readDiagram, withTold, writeTold } from 'meguri';

const diagram = await readDiagram(sql, { name: 'shop.sql' });
writeTold(diagram);
withTold(diagram, newSql);
```

`writeTold` gives the same text, with only what was changed in the drawing. With `withTold`, what is still there keeps its place and its look.
Both throw a `DiagramError` when the drawing has not one text of a kind that can be written; PlantUML is only read.

In code, `writeMermaid(diagram, { page: 0 })` gives the text of a page. It throws a `DiagramError` when nothing on the page can
be told in Mermaid.

`readDiagram(text, { name: 'plan.md' })` reads a text as Markdown because of its name. Without a name it is known by the diagrams in
it. `writeDiagram(diagram)` gives the whole file again.

Files that are too old to be read, such as `.ppt`, `.vsd` or one with a password, give a `DiagramError` with `isTooOld`. What a workbook
of Excel had that is not taken over stands in `unread` of the diagram, and
the diagrams of a file of Markdown that could not be read in `markdown.unread`.

## Tables of a database in code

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

## Formulas in pictures

Give `drawSvg` what `mathjax` gives:

```tsx nocheck
import { mathjax } from 'meguri/math';
import { drawSvg } from 'meguri/react';

const svg = drawSvg(diagram, { formulas: await mathjax() });
```

## Parts of the editor by themselves

These are in `@meguri-dev/core`, and need neither the editor nor a framework:

- `createExplorer` [follows the lines](lines.md#following-the-lines).
- `createPresenter` [presents the pages](slides.md#presenting-the-pages).
- `createPlayer` [tries the screens](screens.md). It needs the whole `diagram` for components that lie on another page.
- `pointTo` makes the text that [points an AI to a part](ai.md#point-an-ai-to-a-part), and `openComments` lists the comments that are not settled.

## Names in a file

These are the names of some looks in the style of a `.drawio` file. Most are those of diagrams.net.

| What it is             | Names                                                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Kinds of lines         | `edgeStyle=entityRelationEdgeStyle`, `shape=pipe`, `sourcePerimeterSpacing`                                                   |
| Bundled lines          | `ties`, `tieSpacing`                                                                                                          |
| Where lines cross      | `jumpStyle`, `jumpSize`                                                                                                       |
| The form of a shape    | `size`, `perimeterSpacing`, `glass`, `double`                                                                                 |
| The radius of a corner | `absoluteArcSize` with `arcSize`                                                                                              |
| Shadows                | `shadowColor`, `shadowOpacity`, `shadowOffsetX`, `shadowOffsetY`, `shadowBlur`                                                |
| Fonts from an address  | `fontSource`                                                                                                                  |
| Paints over the fill   | `meguriPaints`. It is our own: diagrams.net shows only the fill below. In the values of a drawing, it is `paints` of a `look` |
