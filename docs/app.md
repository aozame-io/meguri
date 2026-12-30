# The app

meguri runs in the browser. It is free, needs no account, and your files stay on your computer. Installed on a Mac or a Windows PC, it has a window of its own, and `.megu` and `.drawio` files open with a double-click.

**[Open the app](https://aozame-io.github.io/meguri/app/)**

## Install it

Open the app in Chrome or Edge and press “Install the app”. The same is in the menu of the browser:

| Browser | Menu                                                |
| ------- | --------------------------------------------------- |
| Chrome  | ⋮ → Cast, save, and share → Install page as app     |
| Edge    | … → More tools → Apps → Install this site as an app |

The app opens without a network from the second time on. A new version is there the next time you start it. While no drawing is open, “Update the app” brings it at once.

For a phone or a tablet of Apple, see [On an iPhone or an iPad](#on-an-iphone-or-an-ipad). For Safari and Firefox, see [In other browsers](#in-other-browsers).

## Your drawings

What you draw is kept in the app by itself, without “Save”. The house at the top left, “All drawings”, shows it, the last one first.

- **Rename**: press the name of the drawing at the top.
- **Duplicate and delete**: use the menu ⋯ in the list.
- **Find**: with more than six drawings there is a field above them. It finds a drawing by its name and by the text on its first page.
- **Put it in a file**: press “Save” in the File menu.

::: warning The drawings are only in this browser
They go when you clear its data. “Save all as files (.zip)” saves all that are in no file yet. Do that now and then, and before you move to another computer.
:::

### Earlier states

While you draw, the app keeps the states on the way by itself.

1. Press “History” in the File menu, or in the menu ⋯ of the list.
2. Press a state to see the drawing “As it was”, or what has “Changed since then”.
3. Press “Go back to this state”. The state of now stays in the history, so you can return to it.

### A drawing in a link

“Share” at the top copies a link that has the whole drawing in it. Paste it into a chat or a mail. Whoever opens it sees the drawing, without an account and without a file.

- They get a copy. When they change it, yours stays as it is.
- The link keeps the drawing as it was when you made it. After a change, make a new link.
- The larger the drawing, the longer the link. The app says so when a chat may cut it off. Send a drawing with pictures as a file.

::: warning Everyone who has the link can see all of it
That is also other pages and comments. The drawing is only in the link, behind the `#`, and is sent to no server.
:::

## A folder of drawings

“Open a folder” in the list of drawings shows the drawings of a folder on your computer, and of the folders within it. Press one to open it. “Save” writes to that file.

These files are shown:

- Drawings: `.megu`, `.drawio` and `*.flow.json`
- Texts and tables: [Markdown and MDX](documents.md#files-of-markdown), [CSV and TSV](tables.md#tables-and-files-of-csv)
- Diagrams as texts: [SQL and Mermaid](#files-of-sql-and-mermaid), schemas of Drizzle (`schema.ts`, `….schema.ts`), PlantUML
- Designs of a database: [DynamoDB](database.md#designs-for-dynamodb) (`.dynamo`), [MongoDB](database.md#designs-for-mongodb) (`.mongo`)

After a new start of the app, press “Show the drawings”, and the browser asks once more. Safari and Firefox only read a copy of the folder, and “Save” makes a new file there.

### All files of the folder

“All files” beside the name of the folder shows everything in it as a tree, with the chosen file beside it.

- **PDFs and pictures** are only shown. Text in a PDF can be selected and copied.
- **Texts such as code, CSV and JSON** are changed in place. “Save” or Ctrl+S (⌘S) writes them into the file. A dot in the tree marks what is not saved yet.
- **Drawings and Markdown**: “Edit” opens them in the editor.

## Open a file

- **In the app**: use “Open” or Ctrl+O (⌘O on a Mac).
- **With a double-click**: the first time, choose the app, on a Mac with “Open With” in the menu of the file, on Windows with “Open with”. There you can also make it the app for all files of that kind.
- **In a terminal**, once the app is the one for these files:

  ```sh
  open plan.megu    # Mac
  start plan.megu   # Windows
  ```

Several files open in several windows.

## Save

Only “Save” writes to a file.

- **To the same file**: press Ctrl+S (⌘S). The browser asks once for each file whether the app may change it.
- **To another file, or as another kind**: use “Save as”, or Ctrl+Shift+S.

A window with changes that are not saved in their file asks before it closes. The app keeps them, also when the computer stops: in the list the file is marked with “unsaved changes”.

### Kinds of files

- **Saved as they were**: `.megu`, `.drawio`, [screen flows](screens.md#screen-flows) (`*.flow.json`), [Markdown](documents.md#files-of-markdown), [CSV](tables.md#tables-and-files-of-csv), [SQL and Mermaid](#files-of-sql-and-mermaid)
- **Saved as a new file**: [Visio](files.md#files-of-visio), [PowerPoint](files.md#files-of-powerpoint), [Gliffy and Lucidchart](files.md#files-of-gliffy-and-lucidchart), Excel, PlantUML, and an SVG or a PNG that carries its drawing. The first file stays as it is.

Files of Markdown, CSV, SQL and Mermaid do not hold everything, such as places or colors.

### Files of SQL and Mermaid

A `.sql` file with a `CREATE TABLE`, a [file of Mermaid](text.md#files-of-mermaid) (`.mmd`) and a schema of Drizzle (`.ts`) open as drawings. “Save” writes only what you changed back into the file. Comments, indents and all other statements stay as they are.

Places, colors and notes beside the drawing are not in the file. The app remembers them in this browser. To give them to somebody, share a link or save the drawing as `.megu`.

### When another program changes the file

An AI or an editor may change the file while you have it open. In Chrome and Edge the drawing follows within two seconds, and you stay where you are.

- “See what changed” beside the name lists what the other program did since you last looked. Each change can be put back by itself, and “Got it” ends that.
- What you have not saved yet stays, and the changes of the other program come beside it. “Undo” takes them back.
- Where both changed the same, yours stays. The other state is in the history.

## On an iPhone or an iPad

Open the app in Safari, press the share button, and choose “Add to Home Screen”. From then on it opens in a window of its own, also without a network. [What the fingers do](basics.md#phones-tablets-and-apple-pencil) is under the basics.

- **Save**: press “Save” in the File menu, and choose “Save to Files” in the share sheet. To renew the file that you opened, save with the same name in the same folder.
- **Open**: “Open” reads a copy from Files. A tap on a file in Files cannot open the app.

::: warning In a tab of Safari, drawings go when you do not open the page for a week
Put the app on the Home Screen, or save what matters.
:::

## In other browsers

The app also runs as a page in Safari and Firefox. The list of drawings is there too. They cannot open files with a double-click, or write to a file: “Open” reads a copy, and “Save” downloads a new one.

On a Mac, Safari can still put the app in the Dock with File → Add to Dock.

## Remove it

- **Chrome**: open the app and choose “Uninstall” in the menu ⋮ of its window.
- **Edge**: go to `edge://apps` and choose “Details”, then “Uninstall”.

Your files stay. The drawings that are only in the app go when you also clear its data, so save them as files first.

## Fine points

### The list and the history

- Files are in the list too, once you have opened them (in Chrome and Edge). After a new start of the app, the browser may ask once more. “Remove from the list” leaves the file where it is.
- A drawing without a name is listed with the first words in it: “Untitled (Order)”.
- On an iPhone or an iPad the app starts with the drawing that was open last, and not with the list.
- A drawing is open in one window at a time.
- The search also looks in the folder that is open. Of a very large drawing, only the name is looked at.
- [Shapes of your own](shapes.md#shapes-of-your-own) are kept too, the same for all drawings.
- A state is kept every two minutes while you draw, when you leave the drawing, and before much of it is deleted. All of the last hour stay, then one for each hour of a day, one for each day of a month, and one for each week. There are at most 100 of a drawing.
- A file has a history too, from the first change that you make in the app. Going back changes the file only when you press “Save”.
- The history is only in this browser. It goes with its drawing when you delete that, or remove it from the list.

### Files in a folder

- The app only reads the folder. Before it changes a file, the browser asks.
- Folders with a dot at the start of their name and `node_modules` are left out, and at most 500 files are looked at.
- In Safari and Firefox, open the folder again after a new start or a change by another program. All texts are only shown there.
- When you leave a text that is not saved, or when another program changed the file in the meantime, the app asks first. Marks at the start of a file and the ends of its lines stay as they were.
- A text of more than 1 MB is only shown, up to that length, and so is one in Shift_JIS. Code is colored up to 100 KB.
- “Open” also takes a single PDF. One with a password is not shown. What a PDF or a picture brings to be run is never run.

### Saving files

- When another program has changed the file since you opened it, the app asks before it replaces those changes. A file of Markdown follows the other program only while you have no changes of your own.
- When you open a file again that has unsaved changes, the app asks whether to go on with them.
- `.xml` files can be opened too.
- `.dynamo` and `.mongo` files are written anew as a whole, with the same rows.
- When you open a file of SQL or Mermaid again, new tables and boxes are there, and all others keep their place and color.
- When the file has no words for a change, nothing is written and the app says so. “Save as” with `.megu` keeps all of it. Kinds of Mermaid that can only be read are saved as `.megu` too.
- A file from a newer version of the app is not opened, so nothing in it is lost. Open the app again to update it.
