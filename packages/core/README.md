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

- `@meguri-dev/core/math` draws formulas with MathJax. It needs `mathjax-full` installed.
- `@meguri-dev/core/internal` is for `meguri` alone, and changes without notice.

## Licence

MIT. The package contains no code, shapes or icons of diagrams.net (draw.io), and is not connected with it. The names
are used only to say which files can be opened.
