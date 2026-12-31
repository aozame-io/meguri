# The editor in your app

What an app can tell the editor, and what it gets back.

- To have it running first: [Getting started](start.md)
- All props: [the props of the editor](props.md)
- To read and write drawings without the editor: [Drawings in code](code.md)

> `meguri` is not on npm yet. Until its first version it is in this repository, in `packages/meguri`.

```sh
bun add meguri@alpha @najimu/ui@0.2.1-alpha.11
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

- **Open**: `readDiagram` makes a drawing of a file.
- **Save**: `writeDiagram` makes the content of a file of a drawing.
- **Get the edits**: a drawing is a value that never changes. An edit makes a new one, and `onChange` passes it on: once for each step that can be undone, and not while something is dragged.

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

### The File menu and the bar

| Prop                 | What it does                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `onSave`             | Is called by Ctrl+S (⌘S) on the drawing, and by “Save” in the File menu                           |
| `onOpen`             | “Open” calls it, for a way of the app to open a file in place of one from the device              |
| `fileItems`          | More items of the app in the menu, such as “New”                                                  |
| `name`               | The name of the files that are downloaded, without the end such as `.drawio`                      |
| `barStart`, `barEnd` | The name of the drawing or buttons of the app, at both ends of the bar, so that one bar is enough |

### What can be read, and what cannot

`readDiagram` takes the text of a file or the file itself (a `Blob`). It reads [what the File menu opens](files.md#what-can-be-opened). An SVG, PNG or HTML file has to carry its drawing.

For anything else it throws a `DiagramError`.

- **A file of a later version**: `isNewer` is true. It is refused as a whole, so that saving it here takes nothing out of it.
- **An old form such as `.vsd` or `.ppt`, or a file with a password**: `isTooOld` is true.
- **A mistake in a text**: `line` has the number of the line.

### Handing a file to the reader

To hand over a file in your own `onSave`, use `saveFile(file, name)`.

```tsx file=src/SavedPlan.tsx
import { DiagramEditor, saveFile, writeDiagram } from 'meguri/react';

export const SavedPlan = () => (
  <DiagramEditor
    label="Plan"
    onSave={(diagram) => void saveFile(new Blob([writeDiagram(diagram, 'json')]), 'plan.megu')}
  />
);
```

- On an iPhone or an iPad it opens the sheet with “Save to Files”, as an app on the Home Screen cannot download.
- Call it right after a press.
- It gives `false` when the reader closed the sheet.

## To look at only

With `readOnly` the drawing cannot be changed.

```tsx file=src/Shown.tsx
import { DiagramEditor, type Diagram } from 'meguri/react';

export default function Shown({ diagram }: { diagram: Diagram }) {
  return <DiagramEditor label="Sign-in flow" diagram={diagram} readOnly />;
}
```

- **What is left**: the zoom, the overview, the search, following the lines, the pages, the button that stops the flow, the [measures and the CSS](design.md#measures-and-css), and the downloads.
- **To show a drawing without moving about in it**: [`DiagramView`](workflow.md#how-far-it-is) is much lighter.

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

- **With `readOnly` too**: as here, only comments can be written, and the drawing stays.
- **Where they are kept**: in the file of the drawing, in each of its forms, and in the drawing that `onChange` gets. A picture or a print does not have them.
- **Undo**: leaves the comments alone.

::: warning Names are not checked
The editor takes the name as it is, and a file can be changed by whoever has it. Where it matters who said something, let your server check what is saved.
:::

Two people who write at the same time each have a file of their own. The editor does not put them together.

## Size, words and theme

### The size

The editor is 640 pixels high unless `className` gives it another height. It goes by its own width:

| Width of the editor | What changes                                                                      |
| ------------------- | --------------------------------------------------------------------------------- |
| Below 1040 pixels   | The zoom, the search and more go under “More tools”, so the bar keeps to one line |
| Below 720 pixels    | The list of shapes and the format panel lie over the drawing, closed at first     |

### Colors and the size of texts

The colors follow `UiProvider`, such as its `tokens={{ accent: '#5b5bd6' }}`. Text and buttons in the editor are smaller than those of Najimu around it, so that the drawing keeps the room. `fontSize` and `controlHeight` do not change them.

### Words

- **Left alone**: they follow `UiProvider`, in English, Japanese or Chinese.
- **For one editor**: `locale` sets the language.
- **Single words**: `words={{ save: 'Publish' }}`.

An app gets the words in all three languages. With the condition `meguri-one-language` in your bundler, a page loads only those in the first language of the browser that there are words for, else in English. That is about 45 KB less, compressed.

```ts nocheck
// vite.config.ts
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  resolve: { conditions: ['meguri-one-language', ...defaultClientConditions] },
});
```

With `Bun.build` it is `conditions: ['meguri-one-language']`.

- It is for an app that runs only in the browser and follows its language. `locale` and `UiProvider` then change the words of the editor no more.
- It uses `await` at the top of a script, so it needs a browser from 2021 or later.

### The dark theme

In the dark theme the paper is dark too. Each color of the drawing gets one that stands out from it about as much as before: white fills become dark, black lines light, and a blue stays a blue.

- **The colors in the file**: stay as they are, and so do the color fields in the format panel.
- **A dark color of its own**: is used, where a [color style](design.md#styles) or a `.drawio` file has one.
- **What does not change**: a page whose background is dark by itself, and the colors of pictures.
- **White paper all the same**: `paper="white"`. The reader has “White paper in the dark theme” in the format panel, with nothing chosen.
- **Downloads and prints**: are always on white. For a picture on a dark page, [choose the theme in code](code.md#svg-and-png).

## Keeping the shapes of the reader

The editor forgets [the shapes that the reader kept](shapes.md#shapes-of-your-own) with the page, unless the app saves them:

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

The logos of your own services, for example, can stand in the list of shapes. A set that you give with `iconSets` has icons, frames, and plans made of both.

```tsx file=src/WithIconSet.tsx
import { DiagramEditor, type IconSet } from 'meguri/react';

const coin =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /></svg>';

const team: IconSet = {
  name: 'Our services',
  read: async () => [
    {
      kind: 'icon',
      id: 'pay',
      name: 'Payments',
      group: 'Services',
      uses: 'money',
      image: `data:image/svg+xml,${encodeURIComponent(coin)}`,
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

- **When it is read**: `read` is called when the reader first opens the set, or looks for a shape.
- **In `.drawio` files**: `inFiles` says how the names of its parts begin there. A drawing with such a name uses the set as well.
- **The icons of AWS**: are in [`packages/aws-icons`](https://github.com/aozame-io/meguri/tree/main/packages/aws-icons), which is not on npm yet.

## MathJax

For [formulas](looks.md#formulas), install MathJax in the app and pass `mathjax` on.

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

- **To draw them**: with nothing chosen, the format panel then has “Formulas”. It is turned on for each page.
- **When it is loaded**: with the first page that has them turned on. It is about 550 KB when it is sent compressed.
- **Without `formulas`, or when MathJax cannot be loaded**: they stay as they are written.

## Real screens in a flow

Write the name of a screen into the data `screen` of a shape, and give the screen of that name with `screens`. The shape then shows a story of Storybook or Soroe, or a page of your app.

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

::: warning Do not take the name as an address
The name comes from the file, and a file from elsewhere could have any address there. Look it up in a list of your own.
:::

- **Let the reader choose the screen**: with `screenList`, a list of `[{ name, title, group }]`, the format panel has a field for it. `name` is what `screens` is asked for.
- **Let one scenario stand out**: `scenario` takes the id of one of the `scenarios` in the file, and draws faintly what it does not pass.

## Kits and catalogs

### Kits

A [kit](design.md#kits-components-of-other-drawings) lets the reader use the components of another drawing. Give it with `kits`.

```tsx file=src/WithKits.tsx
import { DiagramEditor, readDiagram } from 'meguri/react';

const parts = await readDiagram(await (await fetch('/parts.megu')).blob());

export default function WithKits() {
  return (
    <DiagramEditor label="Sign up" kits={[{ id: 'team', name: 'Team parts', diagram: parts }]} />
  );
}
```

- **When it comes into the drawing**: with the first component that is used of it.
- **When you give another version**: the kit has a button “Update”. The reader says when their drawing changes.
- **`id`**: keep it the same for all versions, as the newer one is found by it.
- **Reading the drawing**: do it once, not each time the page is drawn.

### Catalogs

Open a [catalog](design.md#catalogs-the-real-components-of-a-design-system) with `openCatalog`, and give it with `catalogs`.

```tsx file=src/WithCatalog.tsx
import { DiagramEditor, openCatalog } from 'meguri/react';

const parts = await openCatalog('https://aozame-io.github.io/soroe/demo/showcase/');

export default function WithCatalog() {
  return <DiagramEditor label="Checkout" catalogs={[parts]} defaultCatalogUrls={[]} />;
}
```

- **Let the reader open more of them**: with `defaultCatalogUrls` or `catalogUrls` there is a field for an address.
- **When there is no catalog to read**: `openCatalog` throws a `CatalogError`. Its `problem` says why.

With `onCatalogFiles` the reader can open a catalog on their computer too: there are buttons for a folder and a ZIP.

1. Give the files that you get to `copyOf`, which finds the catalog in them.
2. Open what it found with `openCopy`, and give that in `catalogs`.
3. To have it the next time, keep what `copyOf` gave in IndexedDB. It is plain data that goes in as it is.

The cross of a catalog calls `onCatalogRemove`.

## In a Soroe catalog

The addon `@meguri-dev/soroe-addon` gives each `*.flow.json` file of a [Soroe](https://aozame-io.github.io/soroe/) catalog a page with this editor, where the shapes show the real stories.

```ts nocheck
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

- **Save**: in `soroe dev`, “Save” writes the changes and the comments into the file. A built catalog has no server to save with, so the page is only looked at there.
- **Where the files are**: in `src/`. The option `flowGlob` names another place.
- **Choose a scenario**: in the list above the drawing.
- **Open a story**: below the drawing, all screens and moves are listed with links. Where a screen has several stories, a built catalog lets you choose there which one is shown.
- **Put a component on the page**: they are listed under “Assets”, beside the shapes. Press one, and change its props in the panel. That is for this one place in the drawing, and the stories stay as they are.

### Diagrams of play functions

The docs page of a component whose stories have play functions ends with a diagram, too. The addon plays the stories, and each new look of the page becomes a screen, with lines that say what was typed and pressed.

- **Change it**: edit, try and comment on it like any flow.
- **Save**: writes it beside the stories, as `Form.plays.json` for `Form.stories.tsx`.
- **Made anew**: each time the page is opened. Places, names, comments and what you added stay, and what you deleted does not come back.
- **In a built catalog**: the saved diagrams are there, from all folders of the project. The option `playsGlob` names a place outside of it.
- **Without props to change**: a screen that stops in the middle of a play function.

The screens are 390 wide and as high as the stories need. `parameters` of a component set another size or leave the diagram out; in `preview.ts` they are for all components.

```ts nocheck
parameters: { flow: { screen: { width: 1280, height: 800 } } } // or { flow: { disable: true } }
```

## Files, documents and earlier states

- **`file`**: the way to the file of the drawing. It stands in what [“Copy “here” for the AI”](ai.md#point-an-ai-to-a-part) copies.
- **`follows`**: says that the `diagram` of now was changed by somebody else, such as an AI that wrote the file. The page, the zoom and what is chosen stay, and undo takes that change back too.
- **`documentFolder`**: where a [document of the drawing](documents.md#documents-of-a-drawing) is saved and found again.
- **`earlier`**: an earlier state of the drawing. The panel with [what has changed](review.md#what-has-changed) is open then and lists the differences. The [app](app.md#earlier-states) shows its history this way.

## Large drawings

From 300 shapes and lines on, only those in and around the part in sight are put on the page. The overview, the search and the saved files always have everything.

The graphics card paints the shapes and lines. That helps most when thousands of things are in sight at once.

- **What it takes**: WebGL 2 and a program of about 300 KB, which is loaded when it is needed.
- **The look**: is the same. Only letters may stand up to half a dot elsewhere.
- **When the browser draws SVG**: until the program is there, and wherever it cannot run. Where there is no real graphics card, it does so too, unless thousands of things are in sight. Prints and downloads are always made of SVG.

::: tip Looking for the element of a shape in your tests
The elements of the shapes stay on the page, unseen, for the pointer. From 300 shapes and lines on, only those around the pointer are there. Bring the shape into sight and move the pointer onto it first.
:::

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

A browser that cannot start WebAssembly is like the first row. The programs in WebAssembly are part of the script: there is no file to put anywhere.

## On a server

An app that makes the first HTML on a server can use them too.

| Part                             | What is in the HTML of the server                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `DiagramEditor`, `DiagramCanvas` | Only what is around the drawing, such as buttons and panels. The drawing comes when the browser takes over |
| `DiagramView`                    | The drawing too. The widths of texts are estimated, and measured in the browser before the page is seen    |

- **Where to read the drawing**: a server has no `localStorage`. If you read from there, as in [Getting started](start.md), do it in `useEffect`, as under [Opening and saving](#opening-and-saving).
- **The styles**: come with the editor when a bundler builds the app. A page without a build links `meguri/styles.css` after `@najimu/ui/styles.css`.
- **Only a picture**: take the functions in [Drawings in code](code.md).

## Not here yet

Several people cannot work on one drawing at the same time yet.
