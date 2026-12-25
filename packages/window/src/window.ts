/** The window as a program sees it: a small page to draw on, and what the system does for it. */
import type { PageElement } from './page/elements';
import { NOTHING } from './page/listening';
import { Page, type PageOptions } from './page/page';
import type { Asked, FileKind, Held, Pressed, Question, Rule, Told } from './talk';

export type WindowOptions = Pick<PageOptions, 'widthOf'> & {
  rules?: readonly Rule[];
  /** There is something to say that is no answer: a file was read, or a timer rang. */
  onWork?: () => void;
};
/** What the program does itself. */
export type WindowActions = {
  /** A key that nothing on the page took. */
  key?: (key: string, held: Held) => void;
  /** The program was begun with a file, or one was dropped on it. */
  open?: (path: string) => void;
  /** The button that closes the window. Without this it closes. */
  close?: () => void;
};
export type Window = ReturnType<typeof createWindow>;

const heldIn = ({ shift, ctrl, meta, alt }: Held) => ({
  shiftKey: shift,
  ctrlKey: ctrl,
  metaKey: meta,
  altKey: alt,
});

/** One answer after the other: the system shows one question at a time. */
function createAnswers<T>(): { wait: () => Promise<T>; give: (answer: T) => void } {
  const waiting: ((answer: T) => void)[] = [];
  return {
    wait: () => {
      const { promise, resolve } = Promise.withResolvers<T>();
      waiting.push(resolve);
      return promise;
    },
    give: (answer) => waiting.shift()?.(answer),
  };
}

export function createWindow({ widthOf, rules = [], onWork }: WindowOptions) {
  let asked: Asked[] = [];
  let actions: WindowActions = {};
  const ask = (one: Asked): void => {
    asked.push(one);
    onWork?.();
  };
  const page = new Page({
    widthOf,
    visit: (address) => ask(['visit', address]),
    onChange: () => onWork?.(),
  });
  const place = page.createElement('div');
  page.body.append(place);
  ask(['rules', rules]);
  ask(['root', place.number]);
  const resized = new Set<() => void>();
  const chosen = createAnswers<string | null>();
  const answers = createAnswers<boolean>();

  const clip = (type: 'copy' | 'cut' | 'paste', text = ''): boolean =>
    page.tell(page.activeElement, type, {
      clipboardData: {
        files: [],
        getData: () => text,
        setData: (_: string, copied: string) => ask(['copy', copied]),
      },
    });
  /** The keys that a browser knows itself. */
  const knows = (key: string): boolean => {
    if (key === 'c') return clip('copy');
    if (key === 'x') return clip('cut');
    if (key === 'v') ask(['paste']);
    return key === 'v';
  };
  const onKey = ({ type, key, code, ...held }: Extract<Told, { type: 'key' | 'keyup' }>): void => {
    const about = { ...heldIn(held), key, code };
    const isDown = type === 'key';
    if (page.tell(page.activeElement, isDown ? 'keydown' : 'keyup', about) || !isDown) return;
    const isShortcut = (held.ctrl || held.meta) && !held.shift && !held.alt;
    if (!isShortcut || !knows(key.toLowerCase())) actions.key?.(key, held);
  };
  const under = (number: number): PageElement => page.numbered(number) ?? place;
  const onPointer = (told: Pressed): void => {
    const about = {
      ...heldIn(told),
      clientX: told.x,
      clientY: told.y,
      button: told.button,
      pointerId: 1,
      pointerType: 'mouse',
    };
    page.tell(under(told.on), `pointer${told.type}`, about);
    if (told.type === 'up' && told.button === 0 && told.clicks === 2)
      page.tell(under(told.on), 'dblclick', about);
  };

  return {
    page,
    /** The element that fills the window. */
    place,
    /** Calls `tell` whenever the window has another size. */
    onResize(tell: () => void): () => void {
      resized.add(tell);
      return () => void resized.delete(tell);
    },
    act(next: WindowActions): void {
      actions = next;
    },
    title: (name: string) => ask(['title', name]),
    /** The file to open, or to write into; `null` when none is chosen. */
    choose(
      what: 'open' | 'save',
      name: string,
      kinds: readonly FileKind[],
    ): Promise<string | null> {
      ask(['choose', what, name, kinds]);
      return chosen.wait();
    },
    ask(question: Question): Promise<boolean> {
      ask(['ask', question]);
      return answers.wait();
    },
    warn: (title: string, text: string) => ask(['warn', title, text]),
    quit: () => ask(['quit']),

    /** What the window tells of. */
    tell(told: Told): void {
      switch (told.type) {
        case 'size': {
          place.size = { width: told.width, height: told.height };
          for (const tell of resized) tell();
          break;
        }
        case 'down':
        case 'move':
        case 'up': {
          onPointer(told);
          break;
        }
        case 'wheel': {
          const { x, y, dx, dy } = told;
          const about = { clientX: x, clientY: y, deltaX: dx, deltaY: dy, deltaMode: 0 };
          page.tell(under(told.on), 'wheel', { ...heldIn(told), ...about });
          break;
        }
        case 'key':
        case 'keyup': {
          onKey(told);
          break;
        }
        case 'blur': {
          page.defaultView.hear({ ...NOTHING, type: 'blur', target: page });
          break;
        }
        case 'leave': {
          page.tell(place, 'pointerleave');
          break;
        }
        case 'close': {
          if (actions.close === undefined) ask(['quit']);
          else actions.close();
          break;
        }
        case 'open': {
          actions.open?.(told.path);
          break;
        }
        case 'chosen': {
          chosen.give(told.path);
          break;
        }
        case 'answer': {
          answers.give(told.yes);
          break;
        }
        case 'paste': {
          clip('paste', told.text);
          break;
        }
        case 'saved': {
          break;
        }
        default: {
          told satisfies never;
        }
      }
    },
    /** What is to be seen and done since this was asked last. */
    asked(): readonly Asked[] {
      const all = [...asked, ...page.words()];
      asked = [];
      return all;
    },
  };
}
