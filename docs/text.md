# From a text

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
  becomes a [table of a database](database.md#tables-of-a-database) with its columns, and each foreign key a line between two of them
- a [design for DynamoDB](database.md#designs-for-dynamodb), or the JSON of its tables from AWS
- a [design for MongoDB](database.md#designs-for-mongodb), or the JSON of its collections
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

## Kinds of Mermaid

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

## Tables of SQL and pages without a text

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

## Files of Mermaid

“Open” also takes the files of [Mermaid](https://mermaid.js.org) (`.mmd`, `.mermaid`) with one of the diagrams that can be
[made from a text](#from-a-text). The drawing keeps the text, so either can be changed. The editor saves it as `.megu`, and the
[app](app.md#files-of-sql-and-mermaid) can also write the changes back into the file. A Mermaid text that is pasted on the page becomes a diagram in the same way, and SQL with `CREATE TABLE` becomes tables.

Files of PlantUML (`.puml`, `.plantuml`, `.pu`) are opened like this too. Each diagram in one, from its `@start…` to its `@end…`, becomes a page.

Files of SQL (`.sql`) with a `CREATE TABLE` become the [tables of a database](#from-a-text), and keep their SQL in the same way.

A schema of [Drizzle](https://orm.drizzle.team) (`.ts`) becomes [the same tables](#from-a-text). The drawing keeps its text too, and what you change in the drawing goes back into it:

- Only the places that say what you changed are written. Comments, `check`, `$defaultFn`, `$type`, types and other code stay as they are.
- A new name for a table or a column is its name in the database, as in `text('title')`. The names of the program stay, so the code that uses them goes on working.
- Columns that several tables share, such as `...timestamps`, are written out in a table when you change one of them there.
- When you delete a table or a column, what the schema says of it goes too, such as its references, indexes and `relations`. Other code that uses it is left for TypeScript to point out.
- Schemas for other databases than PostgreSQL, MySQL and SQLite are only read.

“Download Mermaid” in the File menu writes the page as a `.mmd` file:

- A page that was made of a text of Mermaid gives
  that text again, with all that was changed on the page. Comments and the order stay as they were written.
- A page with nothing but tables of a database becomes an ER diagram (`erDiagram`).
- Any other page becomes a flowchart, with its shapes, texts, lines, colors, and the boxes around them.
- Mermaid lays out the diagram itself. Places, sizes, shadows, pictures and texts beside the shapes are not in the file, and
  a form that Mermaid does not have becomes the nearest one. Keep the `.megu` file for these.
