/** The drawing in the window: the stage of `@meguri-dev/core`, and the keys for files. */
import { createStage, newDiagram, type Stage } from '@meguri-dev/core';
import { actAsPage, type Window } from '@meguri-dev/window';

import { createFiles, type Files } from './files';
import type { Words } from './words';

export type App = { readonly stage: Stage; readonly files: Files };

export function beginApp(window: Window, words: Words): App {
  actAsPage(window);
  const { place } = window;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 舞台が触る分だけを持つ。足りない所は tests/app.test.ts で分かる
  const host = place as unknown as HTMLElement;
  const stage = createStage(host, {
    diagram: newDiagram(words.page),
    onChange: () => files.edited(),
    save: () => () => void files.save(),
  });
  const { editor, commands } = stage;
  // Letters cannot be typed in this window yet. Without this, what is typed next would go nowhere
  const { set } = editor;
  editor.set = (next) => set('typing' in next ? { ...next, typing: undefined } : next);
  const files = createFiles({
    words,
    window,
    now: () => editor.diagram(),
    show(diagram) {
      editor.open(diagram);
      commands.fit();
    },
  });
  const act: Readonly<Record<string, () => void>> = {
    o: () => void files.choose(),
    n: () => void files.create(),
    s: () => void files.saveAs(),
    q: () => void files.close(),
    w: () => void files.close(),
    '0': () => commands.fit(),
  };
  window.act({
    key(name, { ctrl, meta, alt }) {
      if ((ctrl || meta) && !alt) act[name.toLowerCase()]?.();
    },
    open: (path) => void files.open(path),
    close: () => void files.close(),
  });
  const stop = window.onResize(() => {
    stop();
    commands.fit();
    stage.appear();
  });
  place.focus();
  files.edited();
  return { stage, files };
}
