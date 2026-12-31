# Getting started

An editor for diagrams in your own React app, in about five minutes: it opens a drawing, and saves what was changed.

> `meguri` is not on npm yet. These steps work from its first version on. Until then, [try the editor here](examples.md).

## 1. An app

Take your own app. For a new one:

```sh
bun create vite my-app --template react-ts
cd my-app
```

## 2. The packages

```sh
bun add meguri@alpha @najimu/ui@0.2.1-alpha.11   # or npm i, pnpm add, yarn add
```

Write `@alpha` on `meguri`, which has no other version yet. The editor works with the version
of `@najimu/ui` above only, and without the number npm gives another one. If the app has other packages of `@najimu`, give
them the same one.

## 3. The editor

Put this into `src/Plan.tsx`. The first drawing is made from a text, and each later one is what was saved.

```tsx file=src/Plan.tsx
import {
  DiagramEditor,
  diagramFromText,
  readDiagram,
  writeDiagram,
  type Diagram,
} from 'meguri/react';
import { use } from 'react';

const FIRST = `flowchart LR
  cart[Cart] --> paid{Paid?}
  paid -- yes --> sent([Sent])
  paid -- no --> cart`;

// Kept in this browser. To keep it on your server, change these two
async function load(): Promise<Diagram> {
  const kept = localStorage.getItem('plan');
  return kept === null ? diagramFromText(FIRST) : readDiagram(kept);
}
function save(diagram: Diagram): void {
  localStorage.setItem('plan', writeDiagram(diagram));
}

const loaded = load();

export default function Plan() {
  return <DiagramEditor label="Order" defaultDiagram={use(loaded)} onSave={save} />;
}
```

Show it in `src/App.tsx`. `UiProvider` goes around the whole app, once: it gives the editor the light or dark theme and the
language.

```tsx file=src/App.tsx
import { UiProvider } from '@najimu/ui/react';

import Plan from './Plan';

export default function App() {
  return (
    <UiProvider theme="system">
      <Plan />
    </UiProvider>
  );
}
```

## 4. Try it

`bun run dev` shows the editor. Move a shape, press Ctrl+S (⌘S on a Mac), and load the page again: the shape is where you left it.

::: tip The editor is narrow
The app that Vite makes is at most 1126 pixels wide. Delete the rule `#root` in `src/index.css`, and the editor has the whole page.
:::

## 5. Keep it on your server

`writeDiagram` gives a text, and `readDiagram` takes it back. Where it is kept is up to you. With an address that answers
`GET` and `PUT`, the two functions become:

```ts nocheck
async function load(): Promise<Diagram> {
  const answer = await fetch('/api/plan');
  return answer.status === 404 ? diagramFromText(FIRST) : readDiagram(await answer.text());
}
async function save(diagram: Diagram): Promise<void> {
  const answer = await fetch('/api/plan', { method: 'PUT', body: writeDiagram(diagram) });
  if (!answer.ok) alert('This could not be saved. Please try again.');
}
```

## Where to go from here

- **Only to look at:** `readOnly` on the editor, or [a picture without the editor](code.md#a-picture-without-the-editor).
- **`.drawio` files:** `readDiagram` opens them too. [Opening and saving](editor.md#opening-and-saving) has more.
- **Flows that your app runs**, such as approvals: [Workflows in your app](workflow.md).
- **Forms that people make themselves**, and only the drawing inside your own page: [Forms and approvals in your app](forms.md).
- **Preact:** import from `meguri/preact`. The props are the same.
- **Another height:** the editor is 640 pixels high until `className` says something else.
- **HTML that a server makes first:** read the drawing in the browser, as [On a server](editor.md#on-a-server) says.
- **All of it as a small app:** [`examples/react`](https://github.com/aozame-io/meguri/tree/main/examples/react).
