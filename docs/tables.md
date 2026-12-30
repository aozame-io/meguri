# Tables and charts

There are two kinds of tables:

- **A page that is a table** works as a spreadsheet, with sums and sorting. Files of CSV and Excel open as this.
- **A table in a drawing** stands among other shapes, on a page or a slide.

## Tables and files of CSV

“Make a table” on an empty page begins a new one. “Open” takes `.csv`, `.tsv`, `.xlsx` and `.xlsm` files.

### Writing and choosing

- **Go on**: Enter goes down, Tab to the right. The arrow keys work too.
- **Go to the end** of what is filled: hold Ctrl (⌘ on a Mac) and press an arrow key.
- **Choose several**: hold Shift and press an arrow key.
- **Change a cell**: press F2, or double-click it. Escape leaves it as it was.
- **Copy to and from Excel or Google Sheets**: use Ctrl+C and Ctrl+V.

### Going on with a row or a column

Pull the small square at the corner of what is chosen, down or to the right. A double click on it goes as far as the column beside it.

- Numbers, days, weekdays and names such as `WBS-009` count on. All else is repeated.
- One number alone stays the same. Choose two for a step.
- To copy the same thing down, Ctrl+D is enough.

### Sums

Begin with `=`, as in `=B2*C2` or `=SUM(B2:B9)`. While you write, press a cell to put its name in. “Add a sum” in the bar writes the most common ones.

A copy of a sum moves the names in it along. Put `$` before a letter or a number to hold it. The functions are listed under [Fine points](#functions).

### Sorting and formats

- **Add and delete rows and columns**: use the buttons in the bar.
- **Sort**: the rows go by the column that you are in. The names at the top and the sums at the bottom stay where they are.
- **Filter**: besides words, `>10` and `=done` work.
- **Money and percents**: choose them under “Number format”, with as many decimals as you like. The number itself stays as it is.
- **Colors and lines**: use “Color and borders of cells”.
- **Chart**: “Make a chart” puts a [chart](#charts) of what is chosen, or of the whole table, on a page beside it. It follows the table.

### Saving

The table is a page like others, so a `.megu` or `.drawio` file can have tables and drawings. A `.csv` file stays one when you save it.

::: warning CSV holds only the texts of one table
Number formats, colors, borders, widths of columns, charts and other pages are not in it. Save as `.megu` to keep them.
:::

Files of Excel are only read. What you save is a file of its own, and the workbook stays as it is. You cannot save as `.xlsx`, or merge cells on a page that is a table.

## Tables

The list of shapes has a table, one with a title, and one of lanes for a flow through several departments. The first press chooses the whole table, the next one a cell. Hold Shift and press another cell to choose all up to it.

- **Write**: Tab goes on in the next cell. After the last one it adds a row.
- **Move and empty**: the arrow keys go from cell to cell. Delete empties the cells that are chosen.
- **Paste from a spreadsheet**: with a cell chosen, the cells go in from there on. With no table chosen, they become a new one.
- **Move the table**: drag a cell.
- **Widths and heights**: pull a cell at its right or lower edge. The table grows with it.

The format panel has more:

- **With the whole table chosen**: the number of rows and columns, and the color of all cells.
- **With cells chosen**: add, move, delete and select rows and columns, and merge or split cells.
- **Lines**: draw or remove all lines of the cells, those between them, those around them, or those on one side.
- **Same height or width**: rows or columns share the room that they have now.

## Charts

“Chart” among the shapes puts a chart on the page or the slide. “Chart” in the panel on the right says whether it has columns, bars, lines or a pie.

- **Numbers**: “Edit the numbers…” opens the table behind it. Type into the free row or column at the end to go on. You can also paste cells from a spreadsheet.
- **Title**: double-click the chart and write. The size, font and color of the text are those of all letters in the chart.
- **Stacks and values**: columns and bars can lie on each other. Numbers can be shown, in a pie as percents.
- **Colors**: each column of the table has one, and in a pie each row. On slides they are those of the theme until you choose others.

In a [PowerPoint file](slides.md#files-for-powerpoint) it is a chart too, whose numbers can be edited there.

## Fine points

### Functions

- Totals: `SUM`, `AVERAGE`, `MEDIAN`, `PRODUCT`, `MIN`, `MAX`, `COUNT`, `COUNTA`
- With a condition: `SUMIF`, `COUNTIF`, `AVERAGEIF`. In a condition, `*` stands for any letters and `?` for one: `=COUNTIF(A2:A9, "tea*")`.
- Rounding: `ROUND`, `ROUNDUP`, `ROUNDDOWN`, `INT`, `ABS`, `MOD`
- Cases: `IF`, `IFERROR`, `AND`, `OR`, `NOT`
- Texts: `CONCATENATE`, `LEN`

### CSV files

- Rows that you did not change stay as they were, to the letter, with their quotation marks, spaces and line ends.
- UTF-8 and Shift_JIS are read. A file in Shift_JIS is saved in UTF-8.
- A text that Excel would run as a command when it opens the file, such as `=HYPERLINK(…)`, gets a `'` before it if you typed or pasted it. Sums with the functions above stay as they are.
- A table has at most 500,000 rows and 2,000,000 cells.

### Excel files

- Each sheet becomes a table, with its texts, numbers, dates, number formats, colors, borders, sums and widths of columns.
- A sum with a function that is not above keeps its last result as a plain value.
- Colored and bold letters, conditional formatting, merged cells, pictures, charts and hidden sheets are left out, and the app says so.
- Files with a password and old ones (`.xls`) cannot be opened.

### Tables and charts in a drawing

- A merged cell shows the text of its first cell. The others come back when you split it.
- When you resize a table itself, its cells share the new size.
- In a chart, an empty row or column is left out, and a missing number leaves a gap. A pie takes the first column of the table, and leaves out what is not more than 0.
- In a `.drawio` file, tables are tables in draw.io too. Charts are kept, but draw.io shows only their titles.
