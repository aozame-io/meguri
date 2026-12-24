# @meguri-dev/core

The part of [meguri](https://github.com/aozame-io/meguri) that knows no framework and no design system: it reads and
writes `.megu` and `.drawio` files, draws them as SVG or PNG, makes drawings from a text, and shows or edits them on a page.

This is an early version: names and options can still change. For an editor with panels, take `meguri`.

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
- It is made when it first comes into sight. Screens always lie over the shapes, and are not in the SVG, the PNG or the
  print.

## Other entries

- `@meguri-dev/core/math` draws formulas with MathJax. It needs `mathjax-full` installed.
- `@meguri-dev/core/internal` is for `meguri` alone, and changes without notice.

## Licence

MIT. The package contains no code, shapes or icons of diagrams.net (draw.io), and is not connected with it. The names
are used only to say which files can be opened.
