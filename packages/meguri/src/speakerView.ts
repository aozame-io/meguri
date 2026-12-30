/**
 * The window of the speaker while the pages are shown: the page, the next one, the notes and the time. It is a window of
 * its own, so that it can lie on another screen than what the others see, and it is drawn without a framework: those draw
 * into the page that they were begun in.
 */
import { drawSvg, type Diagram, type Formulas } from '@meguri-dev/core';
import { pageAfter } from '@meguri-dev/core/internal';

import type { DiagramWords } from './words';

export type SpeakerOptions = {
  readonly diagram: Diagram;
  /** The pages that follow each other, counted from 0. */
  readonly inTurn: readonly number[];
  readonly formulas: Formulas | undefined;
  readonly words: DiagramWords;
  readonly lang: string;
  /** The time that the talk began, in milliseconds. */
  readonly since: number;
  readonly step: (by: 1 | -1) => void;
  /** The window was closed, by the speaker or from here. */
  readonly onClose: () => void;
};
type Showing = {
  /** How many turns of things have come up. */
  readonly came: number;
  readonly canGo: boolean;
  readonly canGoBack: boolean;
};
export type SpeakerView = {
  /** Shows a page, counted from 0, as the others see it. */
  readonly show: (at: number, how: Showing) => void;
  readonly close: () => void;
};

/** For a dark room, in every theme. */
const CSS = `
:root { color-scheme: dark; font: 16px/1.5 system-ui, sans-serif; }
body { box-sizing: border-box; display: grid; grid-template: auto minmax(0, 3fr) minmax(0, 2fr) / minmax(0, 2fr) minmax(0, 1fr); gap: 16px; height: 100vh; margin: 0; padding: 16px; color: #f1f3f5; background: #16181c; }
header { display: flex; grid-column: 1 / -1; gap: 12px; align-items: center; }
header > :nth-child(2) { margin-inline-end: auto; }
time { font-size: 28px; font-variant-numeric: tabular-nums; }
button { padding: 6px 14px; font: inherit; color: inherit; cursor: pointer; background: #2b2f36; border: 1px solid #7d8590; border-radius: 6px; }
button:disabled { cursor: default; opacity: 0.5; }
:focus-visible { outline: 2px solid #9ec1ff; outline-offset: 2px; }
figure { display: flex; flex-direction: column; gap: 4px; min-height: 0; margin: 0; }
figcaption { color: #b9c0c9; }
img { min-height: 0; max-width: 100%; object-fit: contain; object-position: top left; }
section { grid-column: 1 / -1; overflow: auto; font-size: 24px; white-space: pre-wrap; }
`;

const two = (number: number): string => String(number).padStart(2, '0');
/** The time that has gone by, such as 4:05 or 1:04:05. */
function timeSince(since: number, now: number): string {
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  return hours === 0
    ? `${String(minutes)}:${two(seconds % 60)}`
    : `${String(hours)}:${two(minutes)}:${two(seconds % 60)}`;
}

const STEPS: Readonly<Record<string, 1 | -1>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  PageDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
  PageUp: -1,
};

/** Opens the window. Nothing when the browser does not. */
export function openSpeakerView(options: SpeakerOptions): SpeakerView | undefined {
  const { diagram, inTurn, formulas, words, lang, step, onClose } = options;
  const opened = window.open('', '', 'popup,width=960,height=640');
  if (opened === null) return undefined;
  const { document: page } = opened;
  const made = <K extends keyof HTMLElementTagNameMap>(
    name: K,
    of: Partial<HTMLElementTagNameMap[K]>,
    ...inside: (Node | string)[]
  ): HTMLElementTagNameMap[K] => {
    const element = Object.assign(page.createElement(name), of);
    element.append(...inside);
    return element;
  };
  const pictureOf = (at: number, came = Infinity): string => {
    const pages = diagram.pages.map((one, i) => (i === at ? pageAfter(one, came) : one));
    return `data:image/svg+xml,${encodeURIComponent(
      drawSvg(
        { ...diagram, pages },
        {
          page: at,
          formulas,
          background: diagram.pages[at]?.background ?? '#ffffff',
        },
      ),
    )}`;
  };

  let { since } = options;
  const time = made('time', {});
  const tick = (): void => {
    time.textContent = timeSince(since, Date.now());
  };
  const place = made('span', { role: 'status' });
  const back = made('button', { type: 'button', onclick: () => step(-1) }, words.previousPage);
  const onward = made('button', { type: 'button', onclick: () => step(1) }, words.nextPage);
  const restart = made(
    'button',
    {
      type: 'button',
      onclick() {
        since = Date.now();
        tick();
      },
    },
    words.speakerRestart,
  );
  const [now, next] = [made('img', { alt: '' }), made('img', { alt: '' })];
  const nextName = made('figcaption', {});
  const notes = made('section', { tabIndex: 0, ariaLabel: words.notes });
  time.setAttribute('aria-label', words.speakerTime);
  page.documentElement.lang = lang;
  page.title = words.speakerView;
  page.head.append(made('style', { textContent: CSS }));
  page.body.append(
    made('header', {}, time, restart, place, back, onward),
    made('figure', {}, made('figcaption', {}, words.speakerNow), now),
    made('figure', {}, nextName, next),
    notes,
  );
  tick();
  const ticking = setInterval(tick, 1000);
  page.addEventListener('keydown', (event) => {
    const { key, shiftKey } = event;
    // The space bar presses a button that has the focus
    const isSpace = key === ' ' && page.activeElement?.localName !== 'button';
    const by = isSpace ? (shiftKey ? -1 : 1) : STEPS[key];
    if (by === undefined) return;
    event.preventDefault();
    step(by);
  });
  let isOpen = true;
  let shownAt: number | undefined;
  const end = (): void => {
    if (!isOpen) return;
    isOpen = false;
    clearInterval(ticking);
    window.removeEventListener('pagehide', close);
    onClose();
  };
  const close = (): void => {
    end();
    opened.close();
  };
  opened.addEventListener('pagehide', end);
  // Without the page it was opened from, it shows nothing any more
  window.addEventListener('pagehide', close);
  return {
    show(at, { came, canGo, canGoBack }) {
      const { pages } = diagram;
      const after = inTurn.find((one) => one > at);
      const name = pages[at]?.name ?? '';
      place.textContent = inTurn.includes(at)
        ? words.pageOf(inTurn.indexOf(at) + 1, inTurn.length, name)
        : name;
      now.src = pictureOf(at, came);
      next.hidden = after === undefined;
      if (after !== undefined) next.src = pictureOf(after);
      nextName.textContent = after === undefined ? words.speakerEnd : words.speakerNext;
      const { notes: written = words.noNotes } = pages[at] ?? {};
      // Who has scrolled down to read goes on there while things come up
      if (at !== shownAt) {
        notes.textContent = written;
        notes.scrollTop = 0;
      }
      shownAt = at;
      back.disabled = !canGoBack;
      onward.disabled = !canGo;
    },
    close,
  };
}
