/**
 * Every control of the format panel, whatever is chosen: it changes the drawing, the drawing can be saved and opened again
 * then, and one step back takes the change away. A control that is new is tried here without a test of its own.
 */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { one } from '../../../tests/stage';
import { drawSvg } from '../../core/src/draw/svg';
import { newSlide } from '../../core/src/editor/slides';
import { readDiagram, writeDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import { newDiagram, type Diagram } from '../../core/src/model';
import { SLIDE_SIZES } from '../../core/src/slide';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { canvas, clear, click, key, open, thingsOf, type Opened } from './editorStage';

setupDom();
afterEach(clear);

/** One after the other, each when the one before is done. */
const inTurn = <T>(all: readonly T[], act: (item: T) => Promise<unknown>): Promise<unknown> =>
  all.reduce<Promise<unknown>>(async (before, item) => {
    await before;
    return act(item);
  }, Promise.resolve());

type Sample = {
  opened: () => Promise<Opened>;
  choose: () => Promise<unknown>;
  /** What changes nothing here, as it is so already. */
  sameAs?: readonly string[];
};
const chooseAll = (): Promise<unknown> => key('a', { ctrlKey: true });
/** New shapes from the list on the left, which are chosen all. */
const added = (...names: readonly string[]): Sample => ({
  async opened() {
    const editor = await open({ defaultDiagram: newDiagram('One') });
    await inTurn(names, click);
    return editor;
  },
  choose: chooseAll,
});
const LINE = `<mxCell id="l" value="goes" style="html=1;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="40" y="40" as="sourcePoint"/><mxPoint x="240" y="140" as="targetPoint"/></mxGeometry></mxCell>`;
const read = async (inside: string): Promise<Opened> =>
  open({ defaultDiagram: await readDrawio(fileOf(cells(inside))) });

const SAMPLES: Readonly<Record<string, Sample>> = {
  'a rectangle': added('Rectangle'),
  'two shapes': {
    ...added('Ellipse', 'Cylinder'),
    // New ones stand in a row, and these two are equally high
    sameAs: [
      'Line up / Align top edges',
      'Line up / Align middles',
      'Line up / Align bottom edges',
      'Line up / Same height',
    ],
  },
  'a container': added('Container'),
  'a table': added('Table'),
  'a column of a database': {
    ...added('Database table'),
    // The first thing on the page is the table, and its columns are listed in the panel
    async choose() {
      await key('Escape');
      await key('Enter');
      await click('NN name varchar(255)');
    },
    // These choose a column, and where a row stands goes by the table
    sameAs: [
      'Database table / PK id bigint',
      'Database table / NN name varchar(255)',
      'Position and size / X',
      'Position and size / Y',
    ],
  },
  'a text': added('Text'),
  'a frame': added('Frame, auto layout'),
  'a task': added('Task'),
  'a chart': added('Chart'),
  'a text on a slide': {
    opened: () =>
      open({
        defaultDiagram: { ...newDiagram(), pages: [newSlide('One', SLIDE_SIZES.wide, 'title')] },
      }),
    choose: chooseAll,
  },
  'a line': { opened: () => read(LINE), choose: chooseAll },
  nothing: {
    opened: () => read(PAIR),
    choose: () => key('Escape'),
    sameAs: [
      'Arrange by the lines / Tidy up where they stand',
      'Arrange by the lines / Move apart what overlaps',
    ],
  },
};

type Control = HTMLInputElement | HTMLSelectElement | HTMLButtonElement;
/** Without “More settings”, which has another name once it is pressed: what it shows is in the document before that too. */
const controls = (): Control[] =>
  [
    ...one('aside[aria-label="Format"]').querySelectorAll<Control>(
      'input, select, button:not([data-more])',
    ),
  ].filter(
    (found) =>
      !found.disabled && !found.hasAttribute('hidden') && found.closest('[popover]') === null,
  );
const partOf = (control: Control): string =>
  control.closest('section')?.getAttribute('aria-label') ?? '';
const nameOf = (control: Control): string =>
  `${partOf(control)} / ${
    control.getAttribute('aria-label') ??
    control.closest('label')?.querySelector('span')?.textContent ??
    control.closest('label')?.textContent ??
    control.textContent
  }`;
const tell = async (control: Control, name: string, value: string): Promise<void> => {
  control.value = value;
  control.dispatchEvent(new Event(name, { bubbles: true }));
  await flush();
};
const TYPED = 'typed';
/** What can be done to a control: one thing, or one for each other choice. */
function doings(control: Control): (readonly [string, (found: Control) => Promise<void>])[] {
  if (control instanceof HTMLSelectElement)
    return [...control.options]
      .filter(({ value }) => value !== control.value)
      .map(({ value }) => [value, (found) => tell(found, 'change', value)]);
  if (control.type === 'number') {
    const next = String(Number(control.value) + (control.value === control.max ? -3 : 3));
    return [[next, (found) => tell(found, 'input', next)]];
  }
  if (control.type === 'text') return [[TYPED, (found) => tell(found, 'input', TYPED)]];
  return [
    [
      'pressed',
      async (found) => {
        found.click();
        await flush();
      },
    ],
  ];
}

const isSound = async (diagram: Diagram): Promise<void> => {
  expect(drawSvg(diagram)).not.toMatch(/NaN|Infinity|undefined/u);
  const ids = thingsOf(diagram).map(({ id }) => id);
  await Promise.all(
    (['json', 'drawio'] as const).map(async (form) => {
      const again = await readDiagram(writeDiagram(diagram, form));
      expect(thingsOf(again).map(({ id }) => id)).toEqual(ids);
    }),
  );
};

/**
 * What opens something, says how the next press is meant, or changes only the view. A new control of that kind is added
 * here; any other one that changes nothing is not wired to the drawing.
 */
const OPENING: ReadonlySet<string> = new Set([
  'Shape / Change the shape',
  // “Another font…” asks for its name
  'Text / Font',
  'Text / Open a font file…',
  // Letters are drawn by a browser for that
  'Text / Make the letters a shape',
  'Auto layout / Limit how small and large it gets',
  'Arrange by the lines / Only find new ways for the lines',
  'Arrange by the lines / Space between',
  'Arrange by the lines / The other way round',
  'Page / White paper in the dark theme',
  'Rulers and guide lines / Show rulers',
  'Page / Arrow keys move by',
  'Page / With Shift',
  'Points of the shape / On every side',
  'Paper and background / Choose a picture…',
  'Style rules / Edit the rules…',
  'Style rules / Close',
  'When the page opens / Try it',
  'Layers / Layer 1',
  'Chart / Edit the numbers…',
  'Chart / Close',
  'Motion / Edit the times…',
  'Paints over the fill / Choose on the drawing',
  'Line and corners / Choose on the drawing',
  'Make one shape / Build by drawing over',
]);
/** A button with a color on it opens what that is chosen with. */
const isColor = (name: string): boolean => /: #[\da-f]{6}$/u.test(name);
/** Parts that are the same for whatever is chosen: they are tried once. */
const common = ['Text', 'Look', 'Tags', 'Link and data'] as const;
const seen = new Set<string>();

test.each(Object.keys(SAMPLES))(
  'the panel for %s',
  async (what) => {
    const { opened, choose, sameAs = [] } = SAMPLES[what] ?? added();
    const editor = await opened();
    canvas().focus();
    await choose();
    const isCommon = (name: string): boolean =>
      common.some((part) => name.startsWith(`${part} / `));
    const tried = new Set([...seen].filter(isCommon));
    const idle: string[] = [];
    /** By its name, as others can come before it. */
    const found = (name: string): Control => {
      const control = controls().find((one_) => nameOf(one_) === name);
      if (control === undefined) throw new Error(`${name} is gone`);
      return control;
    };
    /** Tries all that is there, and what comes with it a step deeper. */
    const tryAll = async (deep: number): Promise<void> => {
      await inTurn(controls().map(nameOf), async (name) => {
        // The name of a new style can be typed only until something else is done
        const isThere = controls().some((control) => nameOf(control) === name);
        if (tried.has(name) || !isThere) return;
        tried.add(name);
        seen.add(name);
        await inTurn(doings(found(name)), async ([to, act]) => {
          const was = editor.now();
          const edits = editor.edits();
          await act(found(name));
          if (editor.edits() === edits) {
            // A text can be for the button beside it, which is tried on its own
            if (to !== TYPED) idle.push(name);
            // What it opened is closed again
            if (found(name).getAttribute('aria-expanded') === 'true') await act(found(name));
            return;
          }
          await isSound(editor.now());
          if (deep > 0) await tryAll(deep - 1);
          canvas().focus();
          await key('z', { ctrlKey: true });
          await choose();
          expect([name, to, editor.now()]).toEqual([name, to, was]);
        });
      });
    };
    await tryAll(1);
    expect(idle.filter((name) => !OPENING.has(name) && !isColor(name))).toEqual([...sameAs]);
  },
  120_000,
);
