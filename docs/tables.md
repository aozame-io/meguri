# Tables and charts

There are two kinds of tables: a page that works as a spreadsheet, and a table that is drawn among other shapes.

## Tables and files of CSV

“Open” also takes a table as text (`.csv`, `.tsv`), and “Make a table” on an empty page begins a new one. The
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

“Open” also takes a workbook of Excel (`.xlsx`, `.xlsm`). Each sheet becomes a table, with its texts, numbers and dates, its number formats, colors and borders, its sums
and the widths of its columns. It is only read: the file stays as it is, and the drawing is saved as a file of its own. A sum that is not known here keeps its last
result as a plain value. Colored and bold letters, conditional formatting, merged cells, pictures, charts and hidden sheets are left out, and the app says so. Files with a password and
old ones (`.xls`) cannot be opened.

Merged cells and saving as `.xlsx` are not there.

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

A `.drawio` file keeps the chart, but other editors show only its title. In a [PowerPoint file](slides.md#files-for-powerpoint) it is a
chart too, whose numbers can be edited there.
