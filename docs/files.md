# Kinds of files

What can be opened, what a drawing is saved as, and what is kept of files from other programs.

## What can be opened

Choose the file with “Open” in the File menu.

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

A drawing is saved in the form it came in. One that began here is saved in our own form, `.megu`. One that was opened from a `.drawio` file stays one, so that the others who have the file can go on with it.

|                      | `.megu`                                                           | `.drawio`                                |
| -------------------- | ----------------------------------------------------------------- | ---------------------------------------- |
| What it is           | JSON, with one line for each shape and line                       | The XML of diagrams.net                  |
| Good for             | Drawings beside code: a review shows which shape was changed      | Exchange with diagrams.net and its users |
| What it knows        | Everything this editor can do, also what `.drawio` has no way for | What diagrams.net can do                 |
| Who else can open it | Only this editor so far                                           | Many programs                            |

Changing the form does not change the drawing. Save a `.drawio` file as `.megu` and then as `.drawio` again, and it has the same shapes, lines, layers, pages and looks.

## What is kept in a file

Settings that meguri does not know stay in the file. Open a `.drawio` file and save it without an edit, and what is in it is the same. An edit changes only the shape it is about.

Some of it looks different here than in the program the file comes from:

- Shapes that meguri does not know are rectangles with their text. For the usual icons of cloud services there is a picture of our own.
- A shape that somebody made in draw.io (“Edit Shape”) keeps its form. Letters and pictures within the form are left out.
- Pictures are shown when they are inside the file. One that is only linked to is not fetched.
- Formulas may be plain text. They are drawn as formulas where the app that has the editor in it uses [MathJax](looks.md#formulas).

## Files of Visio

A file of Microsoft Visio (`.vsdx`, `.vsdm`, `.vstx`) becomes a new drawing, and the file itself stays as it is. Save the drawing as `.megu` or `.drawio`. It cannot be written in the form of Visio.

- **Taken over**: pages, groups, the forms and colors of shapes, texts, the colors of the theme, the data of shapes, and links. Connectors stay fastened to their shapes.
- **Changed**: what a background page shows lies on a locked layer of each page that has it. Hatched fillings become one color. A picture that a browser cannot show, such as EMF, becomes a dashed frame.
- **Not read**: formulas, macros, comments, and the names of layers.

The older `.vsd` files cannot be opened. Save them as `.vsdx` in Visio first. A stencil (`.vssx`) is opened below the list of shapes, as [shapes of your own](shapes.md#shapes-of-your-own).

## Files of PowerPoint

In a file of Microsoft PowerPoint (`.pptx`, `.pptm`, `.ppsx`, `.potx`), each slide becomes a [slide](slides.md#slides) here. The file itself stays as it is. Save the drawing as `.megu`, or [download it as `.pptx`](slides.md#files-for-powerpoint) again.

- **Taken over**: shapes, texts, lists, pictures, groups, tables, charts, links and speaker notes. All of them can be changed like other shapes. The colors and fonts become the theme of the drawing.
- **Changed**: what lies on the layout and the slide master is on a locked layer of each slide. SmartArt becomes shapes. Things that come up one by one do so in one of the three ways that there are here.
- **Not read**: animations that move, blink or go away, and how one slide follows another. A video, a formula, or a chart of a kind that is not known here leaves a dashed frame or is missing.

The older `.ppt` files and those with a password cannot be opened. Save them as `.pptx`, without a password, in PowerPoint first.

## Files of Gliffy and Lucidchart

Both are only read, and become a new drawing.

- **Gliffy** (`.gliffy`): pages, layers, groups, shapes, lines and pictures are read. A shape of a form that is not known here becomes a rectangle. Some heads of lines may look different.
- **Lucidchart**: the best way is to export the document for Visio there, and to open that. The “CSV of shape data” (`.csv`) is read too, but it does not say where things stand or what color they have, so meguri lays them out.

## Fine points

- Between `.drawio` and `.megu`, only elements that do not belong to a page or a shape are left behind.
- Settings of a `.drawio` file are drawn even when the panel has no field for them, such as `fillOpacity`. “Edit the look as text…” in the menu of a right click changes them.
- Texts with HTML keep their sizes, fonts, colors, rules and tables. A cell can have a color behind it, `colspan` and `rowspan`. While you type, a line with nothing but `⸻` is a rule.
- Where a connector of Visio cannot go the same way here, straight lines join its corners, so that it looks as it did. Spaces and signs in the names of data become `_`.
- What is on hidden layers in Visio is there, and hidden.
- A text from PowerPoint can break at another word when the computer does not have its font.
