# Diagram app

The [diagram editor](./editor.md) is also an app for a Mac or a Windows PC: a window of its own, a place in the
Dock or the Start menu, and `.megu` and `.drawio` files that open with a double-click. It is free, needs no account,
and your files stay on your computer.

**[Open the app](https://aozame-io.github.io/meguri/app/)**

## Install it

Open the address of the app in Chrome or Edge and press “Install the app”. The same is in the menu of the browser:

| Browser | Menu                                                |
| ------- | --------------------------------------------------- |
| Chrome  | ⋮ → Cast, save, and share → Install page as app     |
| Edge    | … → More tools → Apps → Install this site as an app |

The app opens without a network from the second time on. A new version is fetched while the app is open, and is there
the next time you start it. While no drawing is open, “Update the app” brings it at once.

## Your drawings

What you draw is kept in the app by itself, without “Save”. The house at the top left, “All drawings”, shows it: each with a small picture, the last one
first. The app starts there, and on an iPhone or an iPad with the drawing that was open last.

- Press the name of a drawing at the top to change it. The menu ⋯ in the list renames, duplicates and deletes a drawing. One without a name is listed with the first words in it: “Untitled (Order)”.
- Files are in the list too, once you have opened them (in Chrome and Edge). After a new start of the app, the browser may ask once
  more whether it may open the file. “Remove from the list” leaves the file where it is.
- “Save” in the File menu puts a drawing in a file. From then on “Save” writes there, and the app leaves the file alone until then.
- A drawing is open in one window at a time.
- With more than six drawings there is a field above them. It finds a drawing by its name and by the text on its first page, also in the
  folder that is open. Of a very large drawing, only the name is looked at.
- [Shapes of your own](./editor.md#shapes-of-your-own) are kept too, the same for all drawings.
- The drawings are only in this browser, on this computer or phone. They go when you clear its data. “Save all as files (.zip)” puts
  all that are in no file into one archive. Do that now and then, and before you move to another computer.

### Earlier states

While you draw, the app keeps the states on the way by itself. “History” in the File menu shows them with their times. It is in the menu ⋯ of the list too. Press one to see the drawing “As it was”, or what has “Changed since then”. “Go back to this state” puts it in
the place of the drawing.

- The state of now stays in the history when you go back, so you can return to it.
- A state is kept every two minutes while you draw, when you leave the drawing, and before much of it is deleted.
- All states of the last hour stay, then one for each hour of a day, one for each day of a month, and one for each week. There are at
  most 100 of a drawing.
- A file has a history here too, from the first change that you make in the app. Going back changes the file only when you press “Save”.
- The history is only in this browser. It goes with its drawing when you delete that, or remove it from the list.

### A drawing in a link

“Share” at the top copies a link that has the whole drawing in it: paste it into a chat or a mail. On a phone, “Send with another app”
shows the apps that can send it. Whoever opens the link sees the drawing in their browser, without an account and without a file.

- The drawing is only in the link, behind the `#`. It is sent to no server. Everyone who has the link can see all of it, also other
  pages and comments.
- The link keeps the drawing as it was when you made it. After a change, make a new link.
- Who opens it gets a copy. With their first change, it becomes a drawing of their own, and yours stays as it is.
- The larger the drawing, the longer the link. Some chats cut off a long one, and the app says so. A drawing that is too large for a
  link, such as one with pictures, can be sent as a file.

## A folder of drawings

“Open a folder” in the list of drawings shows the `.megu`, `.drawio` and `*.flow.json` files of a folder on your
computer, those in the folders within it, the [files of Markdown and MDX](./editor.md#files-of-markdown), and [tables](./editor.md#tables-and-files-of-csv) (`.csv`, `.tsv`).
Each has a small picture, or the first lines of its text. Press one to open it: “Save” writes to that file, as always.

Files of [Mermaid and SQL](#files-of-sql-and-mermaid) are shown too, and those of [designs for DynamoDB](./editor.md#designs-for-dynamodb) (`.dynamo`) and [MongoDB](./editor.md#designs-for-mongodb) (`.mongo`), schemas of Drizzle (`schema.ts`, `….schema.ts`), and files of PlantUML. PlantUML is only read: what you make of it
is a drawing of its own, saved as `.megu`.

- In Chrome, Edge and the app in a window of its own, the app remembers the folder. After a new start, press “Show the drawings”, and
  the browser asks once more.
- Safari and Firefox only give the app a copy of the folder. All of it can be read, but “Save” makes a new file, and after a new start or
  a change by another program, the folder is opened again.
- The app only reads the folder. Before it changes a file, the browser asks.
- Folders with a dot at the start of their name and `node_modules` are left out, and at most 500 files are looked at.

### All files of the folder

“All files” beside the name of the folder shows everything in it as a tree, with the chosen file beside it.

- PDFs, page by page, with text that can be selected. One with a password is not shown.
- Texts such as code, CSV and JSON. They are changed in place, and “Save” or Ctrl+S (⌘S) writes them into the file. A dot in the tree marks what is not saved yet. Code is colored by its language, up to 100 KB.
- Pictures.
- Drawings and Markdown. “Edit” opens them in the editor.

When you leave, or when another program changed the file in the meantime, the app asks first. Marks at the start of a file and the ends of its lines stay as they were. A text of more than 1 MB is only shown, up to that length, and so is one in Shift_JIS. In Safari and Firefox, which cannot write into a folder, all texts are only shown.

A PDF or a picture is only shown, not changed. “Open” also takes a single PDF. What a PDF or a picture brings to be run is never run.

### The documents of a project

“Project documents” beside the name of the folder is for software that is made step by step, as is common in Japan: requirements, basic design, detailed design, coding, tests, going live. In a folder without them, “Put the documents in” writes a set of Markdown and CSV files, in Japanese. Files that are there already stay as they are, and `プロジェクト.md` says how all of it is written. The pictures and the list of screens in the basic design come from the drawing `設計の図.megu` that is put in with it: draw there, then choose “Make a document of the drawing…”. Only Chrome and Edge can write into a folder.

Each requirement, design and test has a number and says what it comes from: a row in a table, or a heading such as `## BD-001 注文画面` with a line `元: REQ-001` below it. One that is given up stays, with `状態: 取り下げ`: in its row, or in a line below its heading. From that, the app shows:

- how far each step is, compared with what was planned by today, and the tasks as a Gantt chart. Pull a bar to move its task, or one of its ends for only that day: it is written into the row in `WBS.csv`. With the keyboard, go to a bar, press the left and right arrow keys, with Shift for the last day alone, and then Enter. No other task moves with it. Only Chrome and Edge can write into the file
- what has to be put right: requirements without a design or a test, failed tests without an issue, numbers that are not there, tasks that are late, documents that are missing
- what was made of each requirement, up to the tests and their results
- how many tests went well, and how many bugs they found

A step that nobody has begun is not told as a gap. Press a number or a place to open its file; a table opens with that row chosen, so that you can put it right and save. Changes by other programs show when you come back to the window. An AI can check the same with [`meguri project`](./ai.md#what-the-ai-does-with-it).

## Files of SQL and Mermaid

A `.sql` file with a `CREATE TABLE`, or a [file of Mermaid](./editor.md#files-of-mermaid) (`.mmd`), opens as a drawing. So does a [schema of Drizzle](./editor.md#files-of-mermaid) (`.ts`). “Save” writes your changes back
into it.

- Only what you changed is written. `.dynamo` and `.mongo` files are the exception: they are written anew, with the same rows. Comments, indents and all other statements stay as they are.
- Places, colors and notes beside the drawing are not in the file. The app remembers them in this browser. To give them to somebody,
  share a link or save the drawing as `.megu`.
- When another program or an AI changed the file, open it again: new tables and boxes are there, and all others keep their place and color.
- When the file has no words for a change, nothing is written and the app says so. “Save as” with `.megu` keeps all of it.
- Kinds of Mermaid that can only be read are saved as `.megu`.

## Open a file

- Double-click a `.megu` or `.drawio` file. The first time, choose the app: on a Mac with “Open With” in the menu of the file,
  on Windows with “Open with”. There you can also make it the app for all files of that kind. The browser asks once
  whether the app may open them.
- In a terminal, once the app is the one for these files:

  ```sh
  open plan.megu    # Mac
  start plan.megu   # Windows
  ```

- In the app, with “Open” or Ctrl+O (⌘O on a Mac). It also takes `.xml` files, and an SVG or a PNG that carries
  its drawing.

Several files open in several windows.

## Save

A drawing of the app is kept by itself. This is about files: only “Save” writes to them. Ctrl+S (⌘S) writes to the file that you opened. The browser asks once for each file whether the app may change it.
“Save as”, or Ctrl+Shift+S, puts the drawing in another file.

- A new drawing is saved as a `.megu` file. A `.drawio` file stays a `.drawio` file, so draw.io can still open it. To
  change from one to the other, choose the other kind in “Save as”.
- “Open” also takes a [screen flow](./editor.md#screen-flows), a `*.flow.json` file. It stays one when you save it.
- “Open” also takes a [file of Visio](./editor.md#files-of-visio) (`.vsdx`), [of PowerPoint](./editor.md#files-of-powerpoint) (`.pptx`), and [of Gliffy or Lucidchart](./editor.md#files-of-gliffy-and-lucidchart). It is saved as a new
  `.megu` or `.drawio` file, and the first file stays as it is. So it is with a file of PlantUML (`.puml`).
- “Open” also takes a [file of Markdown](./editor.md#files-of-markdown) (`.md`), with a page for each Mermaid diagram in it. Saving
  writes the diagrams back to the same file. Places and sizes are not saved there.
- “Open” also takes a [table](./editor.md#tables-and-files-of-csv) (`.csv`, `.tsv`), and saves it to the same file. The app says so when something,
  such as a chart, is not kept there. A workbook of Excel (`.xlsx`) is only read, and is saved as a new file.
- When another program has changed the file since you opened it, the app asks before it replaces those changes.
- A window with changes that are not saved in their file asks before it closes. The app keeps those changes too, also when you open
  another drawing or the computer stops: in the list the file is marked with “unsaved changes”, and “Save” still writes them to it.
  When you open that file again, the app asks whether to go on with them.
- A drawing from an SVG or a PNG is saved as a file of its own, and the picture stays as it is.
- A file from a newer version of the app is not opened, so nothing in it is lost. Open the app again to update it.

### When another program changes the file

An AI or an editor may change the file while you have it open. In Chrome and Edge the drawing follows within two seconds, and you stay
where you are.

- What you have not saved yet stays, and the changes of the other program come beside it. “Undo” takes them back.
- “See what changed” beside the name lists what the other program did since you last looked, and “Got it” ends that. Each change can be put back by itself.
- Where both changed the same, such as the text of one shape, yours stays. The other state is in the history.
- In a file of Markdown, this works only while you have no changes of your own. Otherwise “Save” asks before it replaces the file.

## On an iPhone or an iPad

Open the address of the app in Safari, press the share button, and choose “Add to Home Screen”. From then on it opens in a
window of its own, also without a network. [What the fingers do](./editor.md#phones-tablets-and-apple-pencil) is in the
guide of the editor.

- Your drawings are kept in the app, and the last one is there again at the next start. In a tab of Safari they go when you do not open
  the page for a week, so put the app on the Home Screen, or save what matters.
- “Save” in the File menu opens the share sheet: choose “Save to Files” and a folder. Safari cannot write to the file that was opened, so with the
  same name and folder, Files asks whether to replace it.
- “Open” reads a copy from Files. A tap on a file in Files cannot open the app.

## In other browsers

The app also runs as a page in Safari and Firefox, with less: they cannot open files with a double-click or write to
a file. The list of drawings is there too. “Open” reads a copy, and “Save” downloads a new one. On a Mac, Safari can still put the app in the Dock with
File → Add to Dock.

## Remove it

In Chrome, open the app and choose “Uninstall” in the menu ⋮ of its window. In Edge, go to `edge://apps` and choose
“Details”, then “Uninstall”. Your files stay. The drawings that are only in the app go when you also clear its data, so save them as files
first.
