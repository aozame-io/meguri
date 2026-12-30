# meguri

An editor for diagrams in the look of [Najimu](https://github.com/aozame-io/najimu), for
React, Preact and hono/jsx: shapes that are joined by lines, on one page or several, with a file format of its own and `.drawio` files.

This is an early version: names and props can still change.

```sh
bun add meguri@alpha @najimu/ui@0.2.0-alpha.9   # or npm i, pnpm add, yarn add
```

Write `@alpha` on `meguri`, which has no other version yet. The editor works with this
version of `@najimu/ui` only: if the app has other packages of `@najimu`, give them the same one.

```tsx
import { DiagramEditor, readDiagram, writeDiagram } from 'meguri/react';

const drawing = await readDiagram(await (await fetch('/plan.megu')).blob());

export function Plan() {
  return (
    <DiagramEditor
      label="Sign-in flow"
      defaultDiagram={drawing}
      onSave={(diagram) => fetch('/plan.megu', { method: 'PUT', body: writeDiagram(diagram) })}
    />
  );
}
```

| Framework        | Import from     |
| ---------------- | --------------- |
| React 19         | `meguri/react`  |
| Preact 11        | `meguri/preact` |
| hono/jsx, hono 5 | `meguri/hono`   |

- **A form of its own for files.** `.megu` is JSON with one line for each shape, so a review shows what was changed.
- **`.drawio` files in and out.** They can be opened here and in the programs that write them. What a file holds that
  this editor does not know stays in it when it is saved.
- **Visio files in.** `.vsdx` files are opened with their shapes, connectors, text and theme colors.
- **PowerPoint in and out.** Slides of a `.pptx` file can be changed here: shapes, connectors, tables, charts, notes and the theme. They are written as
  a `.pptx` file that can be changed in PowerPoint.
- **Mermaid in and out.** A `.mmd` file or a pasted text becomes a drawing. A diagram that is changed there changes its text, with the
  comments left as they were.
- **Diagrams in Markdown.** The Mermaid diagrams of a `.md` file are pages here, and are saved back into it. The words around them are written in right where they are read, and stay as they are otherwise.
- **PlantUML in.** `.puml` files with sequence, class, use case, component, state and activity diagrams are opened the same way.
- **Lines follow.** A line that ends at a shape moves with it and finds its way around the two shapes.
- **By mouse, finger and keyboard.** Every shape can be reached, moved, joined and written on with the keyboard.
- **Pictures.** `drawSvg` makes an SVG of a page, also on a server, and `drawPng` a PNG, in a browser or with resvg in Bun and Node.js. Both can carry
  the drawing, to be edited again. The editor also prints, or saves a PDF.
- **Real screens.** With the prop `screens`, a shape shows a page of your app or a component, to lay out and try how the
  screens lead to each other. The [README of `@meguri-dev/core`](https://github.com/aozame-io/meguri/tree/main/packages/core#real-screens-in-a-drawing)
  says how. With `screenList`, the reader chooses the screen of a shape from a list.
- **Only a part of it.** `DiagramCanvas` is the drawing without the bar and the panels, to stand in a page of your own. With it people put forms
  together by dragging and draw who approves them: [Forms and approvals in your app](https://github.com/aozame-io/meguri/blob/main/docs/forms.md).
- **Comments.** With the prop `author`, people comment on a place in the drawing, answer and settle, also where the
  drawing itself is only looked at. The comments are in the file.
- **In the colors of Najimu.** The panels come from the tokens of `@najimu/ui`, in the light and the dark theme, in
  English, Japanese or Chinese as `UiProvider` says. The drawing keeps the colors of its file.

The styles come with the editor when a bundler builds the app. A page that hono/jsx draws on a server without a
bundler for CSS puts `<DiagramStyles />` on the page once; a page without a build at all links
`meguri/styles.css` after `@najimu/ui/styles.css`.

[Getting started](https://github.com/aozame-io/meguri/blob/main/docs/start.md) puts it into an app in five minutes.
The [guide](https://github.com/aozame-io/meguri/blob/main/docs/editor.md) has all of it, also in
[Japanese](https://github.com/aozame-io/meguri/blob/main/docs/ja/editor.md) and
[Chinese](https://github.com/aozame-io/meguri/blob/main/docs/zh/editor.md).

## Licence

MIT. The package contains no code, shapes or icons of diagrams.net (draw.io), and is not connected with it. The names
are used only to say which files can be opened.
