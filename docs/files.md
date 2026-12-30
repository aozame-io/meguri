# Kinds of files

What can be opened, what a drawing is saved as, and what is kept of files from other programs.

## What can be opened

| File                                      | What it becomes                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `.megu`, `.drawio`, `.xml`                | A drawing, saved in [the form it came in](#two-forms-of-files)                                          |
| `.png`, `.svg`, `.html`                   | The drawing that is in it, if it was [exported to be edited again](export.md)                           |
| `.mmd`, `.puml`, `.sql`, `.ts` of Drizzle | A drawing that [keeps its text](text.md#files-of-mermaid)                                               |
| `.md`, `.mdx`                             | [A text to write in](documents.md#files-of-markdown), with its diagrams                                 |
| `.csv`, `.tsv`, `.xlsx`                   | [A table](tables.md#tables-and-files-of-csv)                                                            |
| `.dynamo`, `.mongo`                       | A design for [DynamoDB](database.md#designs-for-dynamodb) or [MongoDB](database.md#designs-for-mongodb) |
| `*.flow.json`                             | A [screen flow](screens.md#screen-flows)                                                                |
| `.vsdx`, `.pptx`, `.gliffy`               | A new drawing. The file itself [stays as it is](#files-of-visio)                                        |

## Two forms of files

A drawing is saved in the form it came in. One that began in this editor is saved in our own form, `.megu`, and one
that was opened from a `.drawio` file stays one, so that the others who have the file can go on with it.

|                      | `.megu`                                                           | `.drawio`                                |
| -------------------- | ----------------------------------------------------------------- | ---------------------------------------- |
| What it is           | JSON, with one line for each shape and line                       | The XML of diagrams.net                  |
| Good for             | Drawings beside code: a review shows which shape was changed      | Exchange with diagrams.net and its users |
| What it knows        | Everything this editor can do, also what `.drawio` has no way for | What diagrams.net can do                 |
| Who else can open it | Only this editor so far                                           | Many programs                            |

A drawing that goes from one form to the other and back is the same drawing, with the same shapes, lines, layers,
pages and looks. What came from a `.drawio` file and is not known here goes along into the `.megu` file, and is there
again when the drawing is saved as `.drawio`. Only elements that do not belong to a page or a shape are left behind.

Looks of a `.drawio` file that the panel has no field for are drawn all the same, such as `fillOpacity` and the small picture of a `label`; “Edit the look as text…” changes
them. In texts with HTML, the letters keep their sizes, fonts and colors, `<hr>` is a rule, and the cells of a table stand
beside each other, with the lines around them, their sides and their line breaks. While you type, a rule is a line with nothing but `⸻` in it.

A cell of a table in a text can have a color behind it and be as wide or as high as several (`colspan`,
`rowspan`). Pictures from other servers are not loaded.

## What is kept in a file

What this editor does not know stays in the file. Saving a file without an edit gives the same elements and
attributes back, and an edit changes only the things it is about.

Some of it looks different here than in the program the file comes from:

- Shapes from libraries that meguri does not know are drawn as rectangles with their text. For the usual icons of cloud
  services there is a picture of our own.
- A shape that somebody made in diagrams.net (“Edit Shape”) is drawn as it is. Letters and pictures within its form are left
  out.
- Pictures are shown when they are inside the file. One that is only linked to is not fetched.
- Formulas are drawn as plain text, unless the app brings [MathJax](looks.md#formulas).

## Files of Visio

“Open” also takes the files of Microsoft Visio (`.vsdx`, `.vsdm`, `.vstx`). The drawing becomes one of our
own form and is saved as `.megu`, or downloaded as `.drawio`; the file of Visio stays as it is. Nothing is written in the
form of Visio.

- Pages, groups, shapes with their colors, gradients and text, and the colors of the theme are taken over. Shapes of a
  form that this editor does not have are drawn as they are in Visio, and can be moved, resized and colored like others.
- Connectors stay fastened to their shapes. One whose way cannot be laid here in the same way goes straight from point to
  point, so that the page looks as it did.
- The data of a shape becomes its [data](shapes.md#links-and-data), and its link a link. In names, spaces and signs become `_`. What a background page shows lies on a
  locked layer of each page that has it.
- Pictures are taken over when a browser can show them. For others, such as EMF, there is a dashed frame.
- Formulas, macros, comments and what a layer is called are not read. What is on hidden layers is there, and hidden.
  Hatched fillings become one color.
- The older `.vsd` files cannot be opened. Save them as `.vsdx` in Visio first.
- The shapes of a stencil (`.vssx`) are opened below the list of shapes, as [shapes of your own](shapes.md#shapes-of-your-own).

## Files of PowerPoint

“Open” also takes the files of Microsoft PowerPoint (`.pptx`, `.pptm`, `.ppsx`, `.potx`). Each slide becomes a
[slide](slides.md#slides) here. The drawing is saved as `.megu`, or [downloaded as `.pptx`](slides.md#files-for-powerpoint) again; the first file stays as it is.

- Shapes, texts, lists, pictures, groups, tables, charts, links and speaker notes can be changed like all others. Connectors stay
  fastened to their shapes.
- The colors and fonts become the theme of the drawing, so another theme changes all slides.
- What lies on the layout and the slide master is on a locked layer of each slide that has it. The layouts themselves are not taken over.
- Things come up with the same presses, in one of the three ways that there are here. What moves, blinks or goes away, and how one
  slide follows another, is not read.
- SmartArt comes as shapes. A chart of a kind that is not known here, a video, a formula or a picture that a browser cannot show leaves a dashed frame or is missing.
- A text can break at another word when the computer does not have its font.
- The older `.ppt` files and those with a password cannot be opened. Save them as `.pptx`, without a password, in PowerPoint first.

## Files of Gliffy and Lucidchart

“Open” also takes these too. As with Visio, they are only read, and the drawing is one of our own form.

- **Gliffy** (`.gliffy`): pages, layers, groups, shapes with their colors and texts, lines with what they are fastened to,
  and the pictures in the file. A shape of a form that is not known here becomes a rectangle in its place. Some heads of
  lines may look different.
- **Lucidchart**: the best way is to export the document for Visio there, and to open that. The table that “Export” gives as
  “CSV of shape data” (`.csv`) is read too, with its pages, texts, containers and lines. It does not say where things
  stand or what color they have, so everything is laid out here.
