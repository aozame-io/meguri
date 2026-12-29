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
the next time you start it. While no file is open, “Update the app” brings it at once.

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

- “Recent” lists the files you had open last, in Chrome and Edge. After a new start of the app, the browser may ask once more whether it
  may open the file.

Several files open in several windows.

## Save

Ctrl+S (⌘S) writes to the file that you opened. The browser asks once for each file whether the app may change it.
“Save as”, or Ctrl+Shift+S, puts the drawing in another file.

- A new drawing is saved as a `.megu` file. A `.drawio` file stays a `.drawio` file, so draw.io can still open it. To
  change from one to the other, choose the other kind in “Save as”.
- “Open” also takes a [screen flow](./editor.md#screen-flows), a `*.flow.json` file. It stays one when you save it.
- “Open” also takes a [file of Visio](./editor.md#files-of-visio) (`.vsdx`), [of PowerPoint](./editor.md#files-of-powerpoint) (`.pptx`), and [of Gliffy or Lucidchart](./editor.md#files-of-gliffy-and-lucidchart). It is saved as a new
  `.megu` or `.drawio` file, and the first file stays as it is. So it is with a [file of Mermaid](./editor.md#files-of-mermaid) (`.mmd`) or PlantUML (`.puml`).
- “Open” also takes a [file of Markdown](./editor.md#files-of-markdown) (`.md`), with a page for each Mermaid diagram in it. Saving
  writes the diagrams back to the same file. Places and sizes are not saved there.
- When another program has changed the file since you opened it, the app asks before it replaces those changes.
- A window with changes that are not saved asks before it closes. Before another drawing takes the place of such changes, the app asks
  too, and can save them first.
- What was not saved when the app ended, as when the computer stopped, is there again at the next start, still marked as edited, and
  “Save” writes it to the same file. Each window keeps its own. It is only in this browser, and goes when you clear its data.
- A drawing from an SVG or a PNG is saved as a file of its own, and the picture stays as it is.
- A file from a newer version of the app is not opened, so nothing in it is lost. Open the app again to update it.

## On an iPhone or an iPad

Open the address of the app in Safari, press the share button, and choose “Add to Home Screen”. From then on it opens in a
window of its own, also without a network. [What the fingers do](./editor.md#phones-tablets-and-apple-pencil) is in the
guide of the editor.

- “Save” opens the share sheet: choose “Save to Files” and a folder. Safari cannot write to the file that was opened, so with the
  same name and folder, Files asks whether to replace it.
- “Open” reads a copy from Files. A tap on a file in Files cannot open the app.
- iOS may end the app while another one is in front. What was not saved is there again at the next start, still
  marked as edited. In a tab of Safari it goes
  when you do not open the page for a week, so save what matters.

## In other browsers

The app also runs as a page in Safari and Firefox, with less: they cannot open files with a double-click or write to
a file. “Open” reads a copy, and “Save” downloads a new file. On a Mac, Safari can still put the app in the Dock with
File → Add to Dock.

## Remove it

In Chrome, open the app and choose “Uninstall” in the menu ⋮ of its window. In Edge, go to `edge://apps` and choose
“Details”, then “Uninstall”. Your files stay.
