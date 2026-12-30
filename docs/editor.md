# The editor in your app

What an app can tell the editor, and what it gets back. [Getting started](start.md) puts it into an app in five minutes, all
props are in [a table of their own](props.md), and what works without the editor is in [Drawings in code](code.md).

> `meguri` is not on npm yet. Until its first version it is in this repository, in `packages/meguri`.

```sh
bun add meguri@alpha @najimu/ui
```

```tsx file=src/Plan.tsx
import { DiagramEditor, newDiagram, writeDiagram } from 'meguri/react';

export default function Plan() {
  return (
    <DiagramEditor
      label="Sign-in flow"
      defaultDiagram={newDiagram('Sign in')}
      onSave={(diagram) => {
        void fetch('/plan.megu', { method: 'PUT', body: writeDiagram(diagram) });
      }}
    />
  );
}
```

## Opening and saving

`readDiagram` reads a file and `writeDiagram` writes one. In between, the drawing is a value that never changes: an
edit makes a new one, and `onChange` passes it on, once for each step that can be undone and not while something is
dragged.

```tsx file=src/OpenPlan.tsx
import { DiagramEditor, readDiagram, writeDiagram, type Diagram } from 'meguri/react';
import { useEffect, useState } from 'react';

export default function OpenPlan() {
  const [diagram, setDiagram] = useState<Diagram>();
  useEffect(() => {
    const open = async () => {
      const answer = await fetch('/plan.megu');
      setDiagram(await readDiagram(await answer.blob()));
    };
    void open();
  }, []);
  if (diagram === undefined) return <p>Loading…</p>;
  return (
    <DiagramEditor
      label="Sign-in flow"
      diagram={diagram}
      onChange={setDiagram}
      onSave={(now) => {
        void fetch('/plan.megu', { method: 'PUT', body: writeDiagram(now) });
      }}
    />
  );
}
```

With `onSave`, Ctrl+S (⌘S) on the drawing and “Save” in the File menu call it. The same menu opens a file from the
device; with `onOpen`, the app opens one in a way of its own instead. `fileItems` adds items of the app, such as “New”. With
`barStart` and `barEnd`, the name of the drawing and the buttons of the app stand in the bar of the editor, so that one bar is enough.

`readDiagram` takes the text of a file or the file itself (a `Blob`): one of our own, a `.drawio` file, also with
compressed pages, a page alone (`<mxGraphModel>`), an SVG, PNG or HTML file that carries its drawing, a
[file of Visio](files.md#files-of-visio), [of PowerPoint](files.md#files-of-powerpoint), [of Gliffy or Lucidchart](files.md#files-of-gliffy-and-lucidchart), and [of Mermaid or PlantUML](text.md#files-of-mermaid). For anything else it throws a `DiagramError`. Its `isNewer` is true when the file was made by a later version of the editor: such a file
is refused as a whole, so that saving it here takes nothing out of it.

`saveFile(file, name)` hands a file to the reader in your own `onSave`. On an iPhone or an iPad it opens the sheet with “Save to
Files”, as an app on the Home Screen cannot download there. Call it right after a press. It gives `false` when the reader
closed the sheet.

```tsx file=src/SavedPlan.tsx
import { DiagramEditor, saveFile, writeDiagram } from 'meguri/react';

export const SavedPlan = () => (
  <DiagramEditor
    label="Plan"
    onSave={(diagram) => void saveFile(new Blob([writeDiagram(diagram, 'json')]), 'plan.megu')}
  />
);
```

## To look at only

`readOnly` leaves the zoom, the overview, the search, the window that follows the lines, the pages, the button that stops the flow, the [measures and the CSS](design.md#measures-and-css) and the downloads, and takes
the rest away.

```tsx file=src/Shown.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Shown({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Sign-in flow" diagram={diagram} readOnly />;
}
```

To only show a drawing, without moving about in it, [`DiagramView`](workflow.md#how-far-it-is) is much lighter.

## Comments in your app

With `author`, the name of who is here, [comments](review.md#comments) can be written. Without it, those in the file can only be read.

```tsx file=src/Review.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

type ReviewProps = { diagram: Diagram; onChange: (diagram: Diagram) => void };

export function Review({ diagram, onChange }: ReviewProps) {
  return (
    <DiagramEditor
      label="Order flow"
      diagram={diagram}
      onChange={onChange}
      author="Mika"
      readOnly
    />
  );
}
```

With `readOnly`, as here, only the comments can be changed. They are saved in the file, in each of its forms, and come
with the diagram in `onChange`; a picture or a print does not have them. Undo leaves them alone.

The editor takes the name as it is, and a file can be changed by whoever has it. Where it matters who said something,
let your server check what is saved. Two people who write at the same time each have a file of their own: the editor
does not put them together.

## Size, words and theme

The editor is 640 pixels high unless `className` gives it another height. Below a width of 720 pixels the list of
shapes and the format panel lie over the drawing, and are closed at first. Below 1040 pixels the zoom, “Overview”, the search and
“Measures and CSS” are under “More tools”, so that the bar keeps to one line.

The colors follow `UiProvider` too, such as its `tokens={{ accent: '#5b5bd6' }}`. Text and buttons in the editor are smaller than
those of Najimu around it, so that the drawing keeps the room, and `fontSize` and `controlHeight` do not change them.

The words follow `UiProvider`: English, Japanese or Chinese. `locale` sets the language for one editor, and
`words` replaces single words: `words={{ save: 'Publish' }}`.

An app gets the words in all three languages. With the condition `meguri-one-language` in your bundler, a page loads only
those in the first language of the browser that there are words for, else in English. That is about 40 KB less, compressed:

```ts nocheck
// vite.config.ts
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  resolve: { conditions: ['meguri-one-language', ...defaultClientConditions] },
});
```

With `Bun.build` it is `conditions: ['meguri-one-language']`. It is for an app that runs only in the browser and follows its
language: `locale` and `UiProvider` then change the words of the editor no more. The bundle needs a browser with `await` at the top of a script, as all have since 2021.

In the dark theme the paper is dark too, and each color of the drawing gets one that stands out from it about as much as
before: white fills become dark, black lines light, and a blue stays a blue. The file keeps its colors, and so do the color
fields in the format panel. Where a [color style](design.md#styles) or a `.drawio` file has a dark color of its own, that one is used. A page whose background
is dark by itself looks the same in both themes, and pictures are not changed.

With nothing chosen, the format panel has “White paper in the dark theme”, which shows the drawing as it is in the light
one. `paper="white"` does the same from the app. Downloads and prints are always on white; for a picture on a dark page, use
`drawSvg(diagram, { theme: 'dark' })` or the same with `drawPng`. For an SVG that you put into the HTML of a page, `theme: 'auto'` follows the theme of that page. For a file by itself, `theme: 'reader'` follows the screen of whoever opens it.

## Keeping the shapes of the reader

The editor forgets these shapes with the page, unless the app keeps them:

```tsx file=src/OwnShapes.tsx
import { DiagramEditor, type OwnShape } from 'meguri/react';
import { useState } from 'react';

const KEY = 'my-shapes';
const saved = (): OwnShape[] => JSON.parse(localStorage.getItem(KEY) ?? '[]') as OwnShape[];

export default function OwnShapes() {
  const [shapes, setShapes] = useState<readonly OwnShape[]>(saved);
  return (
    <DiagramEditor
      label="Sign-in flow"
      ownShapes={shapes}
      onOwnShapesChange={(next) => {
        localStorage.setItem(KEY, JSON.stringify(next));
        setShapes(next);
      }}
    />
  );
}
```

`readLibrary` and `writeLibrary` read and write the library files in an app or a script.

## Sets of icons

An app gives the editor such sets with `iconSets`: icons, frames, and plans made of both. The set of AWS is in
[`packages/aws-icons`](https://github.com/aozame-io/meguri/tree/main/packages/aws-icons), which is not on npm yet. A set of
your own looks like this. With `inFiles`, the names that a part has in `.drawio` files, those files show it as well:

```tsx file=src/WithIconSet.tsx
import { DiagramEditor, type IconSet } from 'meguri/react';

const team: IconSet = {
  name: 'Our services',
  read: async () => [
    {
      kind: 'icon',
      id: 'pay',
      name: 'Payments',
      group: 'Services',
      uses: 'money',
      image: 'data:image/svg+xml;base64,…',
    },
    {
      kind: 'frame',
      id: 'zone',
      name: 'Zone',
      group: 'Frames',
      color: '#1f5fbf',
      width: 300,
      height: 200,
    },
  ],
};

export function WithIconSet() {
  return (
    <div style={{ height: '40rem' }}>
      <DiagramEditor label="Our services" iconSets={[team]} />
    </div>
  );
}
```

## MathJax

For [formulas](looks.md#formulas), the app installs MathJax and passes `mathjax` on:

```sh
bun add mathjax-full
```

```tsx file=src/Proof.tsx
import { mathjax } from 'meguri/math';
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Proof({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Proof" defaultDiagram={diagram} formulas={mathjax} />;
}
```

With nothing chosen, the format panel then has “Formulas”, which turns them on for the page. MathJax is about 600 KB when
it is sent compressed, and is loaded with the first page that has them turned on. Without `formulas`, and when MathJax
cannot be loaded, they stay as they are written.

## Real screens in a flow

The data `screen` of a shape has the name of its story. With `screens`, the editor shows the story itself in the shape:

```tsx file=src/Flow.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

const stories = new Map([['pages-sign-in--empty', '/frame.html?id=pages-sign-in--empty']]);

function screens(name: string): HTMLElement | undefined {
  const src = stories.get(name);
  if (src === undefined) return undefined;
  return Object.assign(document.createElement('iframe'), { src, title: name });
}

export function Flow({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Order flow" defaultDiagram={diagram} screens={screens} />;
}
```

The name comes from the file, so look it up in a list of your own and do not take it as an address.

With `screenList`, the format panel has a field to choose the screen of a shape: `[{ name, title, group }]`, where `name`
is what `screens` is asked for.

The prop `scenario` takes the id of one of the `scenarios` in the file, and draws faintly what it does not pass.

## Kits and catalogs

An app gives kits with `kits`. A kit comes into the drawing with the first component that is used of it. When the app
gives another version later, the kit has a button “Update”, so the reader says when their drawing changes.

```tsx file=WithKits.tsx
import { DiagramEditor, readDiagram } from 'meguri/preact';

const parts = await readDiagram(await (await fetch('/parts.megu')).blob());

export default function WithKits() {
  return (
    <DiagramEditor label="Sign up" kits={[{ id: 'team', name: 'Team parts', diagram: parts }]} />
  );
}
```

Keep the `id` the same for all versions, because the drawing finds the newer one by it, and read the drawing once, not
each time the page is drawn.

An app opens a catalog with `openCatalog` and gives it with `catalogs`. With `defaultCatalogUrls` or `catalogUrls` the
reader can open more of them:

```tsx file=WithCatalog.tsx
import { DiagramEditor, openCatalog } from 'meguri/preact';

const parts = await openCatalog('https://aozame-io.github.io/soroe/demo/showcase/');

export default function WithCatalog() {
  return <DiagramEditor label="Checkout" catalogs={[parts]} defaultCatalogUrls={[]} />;
}
```

`openCatalog` throws a `CatalogError` when there is no catalog to read; its `problem` says why.

The buttons for a folder and a ZIP are there with `onCatalogFiles`. `copyOf` finds the catalog in those files, and
`openCopy` opens it. The copy is plain data that IndexedDB can hold. Give what you opened in `catalogs`; its cross calls
`onCatalogRemove`.

## In a Soroe catalog

The addon `@meguri-dev/soroe-addon` gives each `*.flow.json` file of a Soroe catalog a page with this editor, where the
shapes show the real stories:

```ts nocheck
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

In `soroe dev`, “Save” writes the changes and the comments into the file. A built catalog has no server to save with, so
the page is only looked at there. The files are looked for in `src/`; the option `flowGlob` names another place.

Above the drawing is a list of the scenarios in the file. Below it all screens and moves are written as a list, with
links to the stories. Where a screen has several stories, a built catalog lets you choose there which one is shown.

The components of the catalog are listed under “Assets”, beside the shapes. Press one to put it on the page, and change its props in the
panel: that is for this one place in the drawing, and the stories stay as they are. Here every text is shown, in any
language. A screen that stops in the middle of a play function has no props to change.

The docs page of a component whose stories have play functions ends with a diagram, too. The addon plays the stories, and
each new look of the page becomes a screen, with lines that say what was typed and pressed. It can be changed, tried and
commented on like any flow. “Save” writes it beside the stories, as `Form.plays.json` for `Form.stories.tsx`. The diagram
is made anew each time the page is opened: places, names, comments and what you added stay, and what you deleted does not
come back. A built catalog has the saved diagrams, from all folders of the project; the option `playsGlob` names a place outside of it.

The screens are 390 wide and as high as the stories need. `parameters` of a component, or of `preview.ts` for all, set
another size or leave the diagram out:

```ts nocheck
parameters: { flow: { screen: { width: 1280, height: 800 } } } // or { flow: { disable: true } }
```

## Files, documents and earlier states

- `file` is the way to the file of the drawing. The editor puts it into what [“Copy “here” for the AI”](ai.md#point-an-ai-to-a-part) copies.
- `documentFolder` is where a [document of the drawing](documents.md#documents-of-a-drawing) is saved and found again.
- `earlier` is an earlier state of the drawing. The panel with [what has changed](review.md#what-has-changed) is open then, and there is no file to choose.
  The [app](app.md#earlier-states) shows its history this way.

## Large drawings

From 300 shapes and lines on, only those in and around the part in sight are put on the page. The others follow as
the view comes near them. The overview, the search and the saved files always have everything. In a test of your own,
bring a shape into sight before you look for its element.

The graphics card paints the shapes and lines, through WebGL 2 and a program of about 220 KB that is loaded when it is
needed. That helps most when thousands of things are in sight at once. The drawing looks the same, but letters may stand
up to half a dot elsewhere. Until the program is there, and wherever it cannot run, the browser draws the shapes as SVG,
as it does for prints and for downloads. Where there is no real graphics card, the browser does so too, unless
thousands of things are in sight.

The elements of the shapes stay on the page, unseen, for the pointer. Of a drawing with 300 or more shapes and lines,
only those around the pointer are there: in a test of your own, move the pointer onto a shape before you look for its
element.

## With a Content-Security-Policy

This is what a page with a Content-Security-Policy has to allow:

```text
script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:
```

Add the addresses of what your drawings show from elsewhere: pictures to `img-src`, and pages in shapes to `frame-src`.

The editor also works where less is allowed. The files stay as they are, and only this is missing:

| Not allowed                      | What is missing                                                                                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'wasm-unsafe-eval'`             | The browser draws the shapes as SVG, which is slower with thousands of them in sight. Lines go around their own two shapes only. “Groups by their lines” is not among the ways to arrange |
| `'unsafe-inline'` in `style-src` | Prints do not have the size of their sheets                                                                                                                                               |
| `data:` and `blob:` in `img-src` | Previews, PNG downloads, and pictures that are in the file                                                                                                                                |
| `data:` in `font-src`            | The letters of the editor's own buttons are those of the system                                                                                                                           |

A browser that cannot start WebAssembly is like the first row. The two programs in WebAssembly are part of the script:
there is no file to put anywhere.

## On a server

The styles come with the editor when a bundler builds the app. A page without a build links
`meguri/styles.css` after `@najimu/ui/styles.css`.

## Not here yet

Working on a drawing together.
