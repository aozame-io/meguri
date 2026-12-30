# Markdown and documents

Write Markdown with its diagrams in place, make a document of a drawing, and keep the documents of a whole project.

## Files of Markdown

“Open” also takes a text of Markdown (`.md`, `.markdown`). Each code block of `mermaid` in it that can be drawn
becomes a page, called as the heading above it. The file stays a file of Markdown when it is saved:

- Only the diagrams that say something else now are written anew, in the block that they came from. Not a letter of the rest
  changes: words, spaces, line ends and other code blocks.
- Places, sizes and shadows have no words in Mermaid, so they are not saved. To keep them, save the drawing as `.megu`.
- A shape that stands apart from the diagram is not saved either. Only a flowchart takes it in.
- A page that you add comes at the end of the file as a new diagram. When you delete a page, its diagram goes.
- A diagram with a line that cannot be read gets no page. It stays in the file as it is, and the line is told below it. Mend it there, and it becomes a page.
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

## Documents of a drawing

“Make a document of the drawing…” in the File menu writes a text of Markdown or MDX, and shows how it reads. There are three:

- **Design**: each page as a picture, with the tables of a database, the list of its screens, or what leads where. Then what was
  [decided in the comments](review.md#comments), and what is still open.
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

In the [app](app.md), with a folder open, the document is saved into it, beside the drawing. The next time the window finds it there by itself, also when it has
another name or place by then: its first line has the way to the drawing. Only when the drawing itself was moved or renamed, choose the document once more.

- Where somebody changed the text between two marks, it stays, and the window says which part is not as in the drawing.
- When a page is gone but somebody wrote about it, its heading stays with a line that says so.
- A part that you take out does not come back.
- In a text of your own, a mark without the number, such as `<!-- meguri:page order -->` with `<!-- /meguri -->` below it, is filled
  in the same way. An AI does the same with [`meguri document`](./ai.md).

## The documents of a project

“Project documents” beside the name of the folder is for software that is made step by step, as is common in Japan: requirements, basic design, detailed design, coding, tests, going live. In a folder without them, “Put the documents in” writes a set of Markdown and CSV files, in Japanese. Files that are there already stay as they are, and `プロジェクト.md` says how all of it is written. The pictures and the list of screens in the basic design come from the drawing `設計の図.megu` that is put in with it: draw there, then choose “Make a document of the drawing…”. Only Chrome and Edge can write into a folder.

Each requirement, design and test has a number and says what it comes from: a row in a table, or a heading such as `## BD-001 注文画面` with a line `元: REQ-001` below it. One that is given up stays, with `状態: 取り下げ`: in its row, or in a line below its heading. From that, the app shows:

- how far each step is, compared with what was planned by today, and the tasks as a Gantt chart. Pull a bar to move its task, or one of its ends for only that day: it is written into the row in `WBS.csv`. With the keyboard, go to a bar, press the left and right arrow keys, with Shift for the last day alone, and then Enter. No other task moves with it. Only Chrome and Edge can write into the file
- what has to be put right: requirements without a design or a test, failed tests without an issue, numbers that are not there, tasks that are late, documents that are missing
- what was made of each requirement, up to the tests and their results
- how many tests went well, and how many bugs they found

A step that nobody has begun is not told as a gap. Press a number or a place to open its file; a table opens with that row chosen, so that you can put it right and save. Changes by other programs show when you come back to the window. An AI can check the same with [`meguri project`](./ai.md#what-the-ai-does-with-it).
