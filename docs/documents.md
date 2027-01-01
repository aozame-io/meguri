# Markdown and documents

Write Markdown with its diagrams in place, make a document of a drawing, and keep the documents of a whole project.

## Files of Markdown

“Open” takes a text of Markdown (`.md`, `.markdown`), and shows it as it is read, diagrams included. To begin a new one, press “Write a document (Markdown)” on an empty drawing.

### Changing the text

Press a paragraph, a heading, a list, a table or a code block to write in it, right there and in Markdown. Escape or a press beside it ends that.

- **Another paragraph or item**: press Enter. For only a new line, press Shift+Enter.
- **Move an item of a list in or out**: press Tab or Shift+Tab.
- **Tick a box**: press it.
- **Bold and the like**: use the bar, or Ctrl (⌘ on a Mac) with B (bold), I (italic), E (code) or K (link).
- **Add a table, a code block, a line or a diagram**: use the bar.
- **The whole file at once**: “Edit the whole document” in the File menu shows the text beside what is read.

### Changing a diagram

Each code block of `mermaid` becomes a page with a drawing. “Edit the diagram” below a diagram opens it, and “Text” and “Diagram” in the bar change between the two. “Save” writes only the diagrams that changed, each into its own block. Not a letter of the rest changes.

::: warning Places and sizes are not kept in Markdown
Mermaid has no words for places, sizes and shadows, so they are not saved, and neither is a shape that stands apart from the diagram. Save the drawing as `.megu` to keep them.
:::

A diagram with a line that cannot be read gets no page. The line is told below it. Mend it there, and it becomes a page.

## Documents of a drawing

“Make a document of the drawing…” in the File menu writes a text of Markdown or MDX, and shows how it reads. There are three:

- **Design**: each page as a picture, with the tables of a database, the list of its screens, or what leads where. Then what was [decided in the comments](review.md#comments), and what is still open.
- **Decisions and their reasons** (ADR): for each, the reason, the objections and what else was said.
- **Screens and where they lead**: the list of the screens, and for each what is pressed, when that holds, and what comes next.

Write into the document wherever you like. A grey line says what a person should write there.

### After the drawing has changed

Open the window again, press “Renew one made before…” and choose the file. Only what was made of the drawing is made anew, and your words stay.

In the [app](app.md), with a folder open, the document is saved beside the drawing. The next time, the window finds it by itself.

## The documents of a project

This is for software that is made step by step, as is common in Japan: requirements, basic design, detailed design, coding, tests, going live. Open it with “Project documents” beside the name of the folder.

In a folder without them, “Put the documents in” writes a set of Markdown and CSV files, in Japanese. Files that are there already stay as they are. How all of it is written is in `プロジェクト.md`, which comes with them.

### What it shows

- **How far each step is**, compared with what was planned by today, with the tasks as a Gantt chart.
- **What has to be put right**: requirements without a design or a test, failed tests without an issue, numbers that are not there, tasks that are late, documents that are missing.
- **What was made of each requirement**, up to the tests and their results: the [traceability matrix](#the-traceability-matrix-rtm).
- **How many tests went well**, and how many bugs they found.

Press a number or a place to open its file. A table opens with that row chosen, so that you can put it right and save.

### The traceability matrix (RTM)

“Traceability (RTM)” has a row for each requirement, with its designs and its tests.

- **Link**: press the link sign in a cell and tick the designs or tests that belong to the requirement. It is written into their own files, so the matrix is never typed by hand. For the detailed design, unit tests and integration tests, write in their files which design they come from.
- **Only what is left to do**: requirements without a design or a system or acceptance test, and those with a test that failed, is held or has not run.
- **Tree**: each requirement branches to its designs and tests. Press a box to open its file.
- **Save for Excel**: an `.xlsx` file of the rows that are shown, which Google Sheets opens too. It is a copy: what you change there does not come back.

### How numbers are written

Each requirement, design and test has a number and says what it comes from:

- **In a table**: one in each row.
- **In a design**: a heading such as `## BD-001 注文画面`, with a line `元: REQ-001` below it.
- **One that is given up** stays, with `状態: 取り下げ` in its row, or in a line below its heading.

The pictures and the list of screens in the basic design come from the drawing `設計の図.megu`, which is put in too. Draw there, then choose “Make a document of the drawing…”.

### Moving a task in the Gantt chart

Pull a bar to move its task, or one of its ends for only that day. It is written into the row in `WBS.csv`. With the keyboard, go to a bar, press the left and right arrow keys, with Shift for the last day alone, and then Enter. No other task moves with it.

## Fine points

### Markdown and MDX

- A page that you add comes at the end of the file as a new diagram. When you delete a page, its diagram goes. A page is called as the heading above it.
- Only a flowchart takes in shapes that stand apart from it.
- Backspace at the beginning joins a block to the one before it, and ↑ and ↓ go on in the next one.
- Pictures are shown as their names only, and HTML as its text. Nothing in a file is run.
- A file of MDX (`.mdx`) opens and is saved in the same way. `import` and `export`, the tags of components and `{…}` are shown as they are written, and not what a component draws.
- The file has to be in UTF-8. Any other is not opened, because it could not be written back.

### Documents made of a drawing

- With pictures in it, the download is a `.zip` that has them in a folder beside the text.
- A press on a grey line in the app begins to write there. It is not seen on GitHub.
- What was made of the drawing stands between two marks:

```md
<!-- meguri:page order 3f2a91bc -->

## Order

![Order](design-pictures/order.svg)

<!-- /meguri -->

Your own words.
```

- Where somebody changed the text between two marks, it stays, and the window says which part is not as in the drawing.
- When a page is gone but somebody wrote about it, its heading stays with a line that says so.
- A part that you take out does not come back.
- The first line of a document has the way to the drawing, so the document is found also with another name or place. Only when the drawing itself was moved or renamed, choose the document once more.
- In a text of your own, a mark without the number, such as `<!-- meguri:page order -->` with `<!-- /meguri -->` below it, is filled in the same way. An AI does the same with [`meguri document`](./ai.md).

### In a project

- Only Chrome and Edge can write into a folder.
- A step that nobody has begun is not told as a gap.
- Changes by other programs show when you come back to the window.
- An AI can check the same with [`meguri project`](./ai.md#what-the-ai-does-with-it).
