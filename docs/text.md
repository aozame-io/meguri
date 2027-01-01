# From a text

Paste a text, such as Mermaid or SQL, and it becomes a diagram. You can then move and join its shapes like any others.

1. Choose “Insert from text”, under “Text and XML” in the File menu.
2. Paste the text. The diagram goes below what is on the page.

Mermaid, and SQL with `CREATE TABLE`, can also be pasted right on the page.

## Texts that can be read

- **[Mermaid](https://mermaid.js.org)**: flowcharts, sequence diagrams, ER diagrams and [all other kinds](#kinds-of-mermaid)
- **[PlantUML](https://plantuml.com)**: sequence, class, state and activity diagrams, and others. See [what is read](#what-is-read-of-plantuml)
- **SQL**: each `CREATE TABLE` becomes a [table of a database](database.md#tables-of-a-database), and each foreign key a line. Dumps of PostgreSQL and MySQL work too.
- **A schema of [Drizzle](https://orm.drizzle.team)**: TypeScript for PostgreSQL, MySQL or SQLite becomes tables in the same way.
- **DynamoDB and MongoDB**: a [design for DynamoDB](database.md#designs-for-dynamodb) or the JSON of its tables from AWS, and a [design for MongoDB](database.md#designs-for-mongodb) or the JSON of its collections
- **A table**: with commas (CSV), or rows copied from a spreadsheet. Each row becomes a shape. You can also say [how they look and what they are joined to](#a-diagram-from-a-table).
- **A plain list**: what is indented comes from the line above it. `a -> b` and `a -> says -> b` join two.

Nothing is guessed at. When a line cannot be read, you see its number.

## Editing as text

All that a text makes lies in one group, which keeps the text. “Edit as text”, in the bar and in the File menu, shows it beside the drawing. The drawing follows what you type there.

- Only what the text says differently is changed. Colors, links and places that you changed by hand stay.
- Shapes stay where you moved them. New ones come beside those that they are joined to.
- What you delete from the text goes away, with the lines that end there.
- While a text is unfinished and cannot be read, the drawing stays as it was.
- All that you type until you leave the field is one step to undo.

### Changes in the drawing

Mermaid, SQL and Drizzle go both ways. Change words in the drawing, or add and delete shapes, and the text follows. Only the parts that say something else now are written anew. Comments and the order stay as you wrote them. What the text has no words for, such as places and sizes, stays in the drawing.

The other texts do not follow the drawing. What you delete there comes back when you change the text.

### A text of a page drawn by hand

A page that you drew by hand can have a text too, with “Edit as text” in the File menu:

- **Make a text of this page**: all on the page becomes a flowchart of Mermaid.
- **Make SQL of the tables**: tables of a database become SQL for PostgreSQL. Tables that you add later come into it too.
- **Make a Mermaid ER diagram of the tables**: the same, with an ER diagram instead of SQL.

An empty page has a button to begin with a text.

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

Colors stay in the drawing for the kinds from `c4-beta` on. Beginnings with `-beta` are read too. A `title:` between two lines of `---` before the diagram stands above it.

### Changing each kind

- **ER and class diagrams**: rows of a table and members of a class come into the text too, with their keys and types.
- **Sequence diagrams**: the higher message comes first in the text. A message that you draw in a frame is told in that frame.
- **Mind maps**: join a shape to another one with a line, and it comes from that one. They come into the text in the order that you see, from the top. [Mind maps](arrange.md#mind-maps) has the keys.
- **Gantt charts**: drag a bar or its ends to change its dates. Tasks that wait for it (`after`) go with it. Drag it up or down to put it in another row or section. The arrow keys move it by a day or a row. A copy of a bar is a new task.
- **C4 diagrams**: a box says its name, then what it is and what it is made with (`[Container: Go]`), then what it does. Boxes and boundaries can be dragged to another boundary.

## Opening and writing files

“Open” makes diagrams of files with such texts too. The drawing keeps the text, so you can change either.

- **Mermaid**: `.mmd`, `.mermaid`
- **PlantUML**: `.puml`, `.plantuml`, `.pu`. Each diagram, from its `@start…` to its `@end…`, becomes a page.
- **SQL**: `.sql` with a `CREATE TABLE`
- **A schema of Drizzle**: `.ts`

The editor saves them as `.megu`. The [app](app.md#files-of-sql-and-mermaid) can also write the changes back into the file.

### Files of Mermaid

“Download Mermaid” in the File menu writes the page as a `.mmd` file:

- **A page made from Mermaid** gives its text again, with what you changed in the drawing.
- **A page with only tables of a database** becomes an ER diagram (`erDiagram`).
- **Any other page** becomes a flowchart.

::: warning Places and sizes are not in a Mermaid file
Mermaid lays out the diagram itself. Shadows, pictures and texts beside the shapes are not in the file either, and a form that Mermaid does not have becomes the nearest one. Keep the `.megu` file for these.
:::

## A diagram from a table

Each row of a table becomes a shape, with what its `name` column says, or its first one. Lines with a `#` before the table say how the shapes look and what they are joined to, in the words that draw.io has for them. `%name%` stands for what a row has in that column.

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

`list`, `container`, `nodespacing` and `edgespacing` do nothing. A picture on another server is not loaded.

## Fine points

### What is left out

- Names of forms that meguri does not know, links, icons, pictures and the theme of Mermaid, and `skinparam`, titles, legends and `!include` of PlantUML are left out.
- meguri lays everything out. `-left->` and the like say only whether something comes before or after.
- As long as you have moved nothing, and when the text turns the direction of the diagram, everything is laid out again.
- Take the group apart, and the shapes stay as they are but no longer have a text. A `*.flow.json` file does not keep the text either.

### What is read of PlantUML

- `@startuml`: sequence, class, object, entity, use case, component, deployment, state and activity diagrams. Swimlanes of an activity diagram stand side by side.
- The C4 model (`Person`, `Container`, `Rel` …) and the first kind of activity diagram (`(*) --> "Step"`)
- Mind maps (`@startmindmap`), work breakdowns (`@startwbs`), Gantt charts (`@startgantt`) and data (`@startjson`, `@startyaml`)

### Mermaid

- Signs that Mermaid does not take in a name or a type become `_`. A row of an ER diagram that names no type gets the type `any`.
- The ends of a line say how many there are in an ER diagram, and what one is to the other in a class diagram. An end that has no meaning there becomes “exactly one”, or an open arrow.
- In a state diagram every line is an arrow. Small circles without a text are where all begins and ends.
- In a sequence diagram, only a line between two lifelines is a message.
- A bar of a Gantt chart moves by whole days, or by minutes or hours where the text is written in those. Days without work (`excludes`) are gray and not counted. A new rectangle in the group of the chart is a new task too.
- A new shape in a C4 diagram is a `System`, or a `Person` when it looks like one, until you write such a second line in it. Colors are written as `UpdateElementStyle` and `UpdateRelStyle`.
- These stay in the drawing: colors of sequence diagrams and Gantt charts, colors of C4 boundaries, and in mind maps the colors, texts on lines and a second line to the same shape.

### SQL

- A table or a column that gets another name stays the same one. It keeps its place, colors and lines, and the statements that use the name change too.
- Statements that a drawing does not hold, such as a view, stay as you wrote them.
- SQL for SQLite has no words for descriptions, so they stay in the drawing.
- When two tables have the same name, the second one is left out of the SQL. Until the SQL can say what is in the drawing, its text stays as it was.

### Drizzle

- The code is only read, never run. A value that only the running program knows stays out.
- Paste the files of a schema one after the other when it has several. Where nothing says `references`, the lines come from its `relations`. `/** … */` becomes a description.
- When changes are written back, comments, `check`, `$defaultFn`, `$type`, types and other code stay as they are.
- A new name for a table or a column is its name in the database, as in `text('title')`. The names in the program stay, so the code that uses them goes on working.
- Columns that several tables share, such as `...timestamps`, are written out in a table when you change one of them there.
- When you delete a table or a column, what the schema says of it goes too, such as its references, indexes and `relations`. Other code that uses it is left for TypeScript to point out.
- Schemas for other databases than PostgreSQL, MySQL and SQLite are only read.
