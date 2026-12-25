/** The app as it is in a browser. Only the drawing is not painted here: the window does that, over the page. */
import '@soroe/ui/fonts.css';
import '@soroe/ui/styles.css';
import { paintInto, type StageLayers } from '@meguri-dev/core';
import { drawInWindow } from '@meguri-dev/window/over';
import rules from 'stage-rules';

import { App, type AppProps } from '../../app/src/app';
import { jsx, render } from '../../app/src/runtime';
import { createSession } from '../../app/src/session';
import { languageOf, wordsIn } from '../../app/src/words';
import { giveFile } from './file';
import { screens } from './sample';

import '../../app/src/page.css';

/** What the page shows over a drawing. Menus and dialogs are asked for by what they are, the rest by where it lies. */
const OVER = '[popover]:popover-open, dialog[open]';
function* over(host: HTMLElement): Iterable<Element> {
  yield* document.querySelectorAll(OVER);
  // The field for a text, the signs of comments, and real screens
  for (const own of host.children)
    if (own.classList.contains('meguri-screens')) {
      for (const one of own.querySelectorAll('.meguri-screen')) yield one;
    } else yield own;
  // The search, the small map, the buttons for letters, and the panels of a narrow window
  for (const beside of host
    .closest('section')
    ?.querySelectorAll('[class*="over-canvas"] > *, aside') ?? [])
    yield beside;
}
const veil = (): number => (document.querySelector('dialog:modal') === null ? 0 : 0.4);

function untilWide(width: number): Promise<void> {
  return new Promise((resolve) => {
    const look = (): void => {
      if (innerWidth < width) requestAnimationFrame(look);
      else resolve();
    };
    look();
  });
}
/** For measuring: the same window and the same page, which paints the drawing itself. */
const isPlain = Reflect.get(globalThis, 'isPlain') === true;
if (!isPlain)
  paintInto((host) => {
    const page = drawInWindow(host, { rules, over, veil });
    const [place] = page.body.childNodes;
    const [paper, front] = ['meguri-paper', 'meguri-over'].map((name) => {
      const svg = page.createElementNS('', 'svg');
      svg.setAttribute('class', name);
      place?.append(svg);
      return svg;
    });
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 舞台が触る分だけを持つ、小さな DOM の要素
    return [paper, front] as unknown as StageLayers;
  });
giveFile();
// The page begins before it has the size of the window. What is laid out now would be fitted into nothing
await untilWide(Number(Reflect.get(globalThis, 'windowWidth')));
const language = languageOf(navigator.languages);
document.documentElement.lang = language;
const words = wordsIn(language);
// There is nothing to install: it is an app already
const nothing: AppProps['pwa'] = {
  get: () => ({ way: undefined, ready: false, installed: true, online: true, copied: undefined }),
  subscribe: () => () => {
    // It never changes
  },
  install: () => Promise.resolve(false),
  update() {
    // The window brings its page with it
  },
};
const root = document.querySelector('#app');
if (root !== null)
  render(jsx(App, { language, words, session: createSession(words), pwa: nothing, screens }), root);
