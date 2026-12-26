# @meguri-dev/core

The part of [meguri](https://github.com/aozame-io/meguri) that knows no framework and no design system: it reads and
writes `.megu`, `.drawio` and `*.flow.json` files, draws them as SVG or PNG, makes drawings from a text, and shows or edits them on a page.

This is an early version: names and options can still change. For an editor with panels, take `meguri`.

```sh
bun add @meguri-dev/core@alpha   # or npm i, pnpm add, yarn add
```

```ts
import { drawSvg, readDiagram } from '@meguri-dev/core';

const drawing = await readDiagram(await (await fetch('/plan.megu')).blob());
document.body.innerHTML = drawSvg(drawing);
```

To look around in a drawing with the mouse, a finger or the keyboard, put it on a stage. `fixed: true` changes nothing.

```ts
import { createStage } from '@meguri-dev/core';

import '@meguri-dev/core/stage.css';

const stage = createStage(document.querySelector('#plan'), { diagram: drawing, fixed: true });
stage.commands.fit();
stage.appear();
```

The stage follows the `color-scheme` of the page. Say one in the CSS of the app, such as `:root { color-scheme: light }`:
some bundlers need it there to write `light-dark()` for older browsers.

## Real screens in a drawing

A shape can show a page of an app, or a component, in place of its picture. Put the name of the screen into the data of
the shape under `screen`, and say what belongs to that name:

```ts
const pages = new Map([['sign-in', '/app/sign-in']]);

createStage(host, {
  diagram: drawing,
  screens(name) {
    const src = pages.get(name);
    if (src === undefined) return undefined;
    return Object.assign(document.createElement('iframe'), { src, title: name });
  },
});
```

- The name comes from the file. Look it up in a list of your own; a file from elsewhere could name any address.
- A screen moves with its shape. A double click, or Enter on the chosen shape, lets the reader use it; a press beside it
  ends that, and so does Escape when it is not an `<iframe>`.
- It is made when it first comes into sight. What stands before it in the order of the
  drawing is seen over it.
- `drawSvg` and `drawPng` draw the shape and not the screen. For the screens too, give them pictures of these:
  `drawPng(diagram, { screens: await stage.screenPictures() })`. That has the `<iframe>`s of the same origin that have been in
  sight; no page can look into the others.

## Playing a drawing

`createPlayer` shows the screens of a page one at a time, and goes from one to the next as its lines say:

```ts
const player = createPlayer(host, { page: drawing.pages[0], screens, onChange: showMoves });
player.moves(); // [{ label: 'Open the cart', … }]
player.go(player.moves()[0]);
```

- A line from a shape that stands on a screen, such as a button, begins at that place: a press there goes on.
- On a real screen, a shape without a text that a line begins at is only the mark of a place, and is not seen here.
- A line from the screen itself has no place. `moves` tells it, for a button of your own beside the screen.
- `trigger` of a move says what begins it when that is no press: the pointer over the place, a drag, a key, or time. The player
  sees to that by itself.
- `deeds` of a shape are what it does without a line: it goes back, or gives a style of the drawing another value. `when`, of a
  deed or a line, is what a style has to be for it. Give the whole `diagram` beside `page`, because its styles are in it. The
  drawing stays as it is, and `restart` gives the styles their first values again.
- A screen with `starts` is one to begin with, when `start` says no other. With `fills`, a small screen is as large as the host.
- A shape with a link opens it in a new tab. Give `visit` to open it in another way.
- With `scenario`, only the screens and moves of that way are there. `scenariosOf(drawing, page)` lists the ways: the ids
  are in the data `scenarios` of shapes and lines, with the names that a `*.flow.json` file gives them.
- A shape without a real screen is shown as it is drawn, with what stands on it.

## Following the lines

`createExplorer` shows one shape of a page with what the lines join it with, laid out anew. A press on another shape goes
on to that:

```ts
const explorer = createExplorer(host, {
  page: drawing.pages[0],
  start: 'orders',
  onChange: showName,
});
explorer.setWay('out'); // only where the lines lead to; 'in' is what leads there
explorer.setLevels(3); // up to three lines away
explorer.now(); // { id: 'orders', name: 'Orders' }
```

- Without `start`, it begins at the shape with the most lines. `go(id)` and `back()` do what the reader can do too.
- Of more than 13 shapes beside one, 12 are shown, and a sign for the others that `more` gives the words for.

## Screen flows

`readDiagram` also opens a `*.flow.json` file, the form of
[Story Flow](https://github.com/zigbang/storybook-addon-story-flow) and of the screen flows of Soroe. Its screens become
shapes whose `screen` is the id of the story, so `screens` can show the stories themselves. `writeDiagram` writes the same
form again: screens, branches and moves where every reader of such files looks for them, and what they have no place for,
such as places and colors, under `x-meguri`.

## Comments

What people say about a page is in its `comments`: who, when and what, the place on a shape or on the sheet, and the
replies. They are saved in each form of a file, and no picture shows them. On a stage, `stage.editor.comment(change)`
changes them, also while the drawing is `fixed`; it is no step for undo. `stage.pinsOn({ pins, onPress })` puts signs
on the drawing. With the tool `comment`, a press calls `onComment` of the stage with the place for a new one.

## Other entries

- `@meguri-dev/core/math` draws formulas with MathJax. It needs `mathjax-full` installed.
- `@meguri-dev/core/resvg` lets `drawPng` work without a browser. It needs `@resvg/resvg-js` installed.
- `@meguri-dev/core/internal` is for `meguri` alone, and changes without notice.

## Licence

MIT. The package contains no code, shapes or icons of diagrams.net (draw.io), and is not connected with it. The names
are used only to say which files can be opened.
