/** Mind maps of Mermaid: the drawing that they make, and what is changed in it, as the text says it. */
import { describe, expect, test } from 'bun:test';

import { NO_THING } from '../src/brands';
import { inserted, removed, withLine, withLook, withText } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { newLine, newShape } from '../src/file/fresh';
import { endAt, plain, richOf, type Shape } from '../src/model';
import { loadLate } from '../src/more/later';
import { diagramFromText } from '../src/written/fromText';
import { thingId } from './ids';
import { ideasOn, MINDS, mindEdits, saidBy } from './mindEdits';
import { open, told, type Told } from './toldEditor';

await loadLate();

const TEXT =
  'mindmap\n  root((Tea))\n    %% where from\n    Origins\n      China\n      ::icon(fa fa-leaf)\n    b[Kinds]\n      :::large\n      Green\n      Black';
const after = (change: (all: Told) => void, text = TEXT): string => {
  const all = told(text);
  change(all);
  return all.text();
};
const write = (all: Told, from: string, to: string): void => {
  all.editor.edit((page) => withText(page, all.shape(from).id, richOf(to)));
};
/** Another one that comes from `from`. */
const grow = (all: Told, from: string, label: string, form = 'rectangle'): void => {
  const { id, parent = '', box } = all.shape(from);
  const made = {
    // A map goes by what is seen: lower than all of them, it is the last one
    ...newShape(form, thingId(parent), { ...box, x: box.x + 200, y: box.y + 500 }),
    text: richOf(label),
  };
  const line = newLine(thingId(parent), endAt(id), endAt(made.id), 'around');
  all.editor.edit((page) => inserted(page, [made, line]));
};

describe('the drawing of a text', () => {
  test('has a line from each one to those that stand further in', () => {
    const { texts, joins } = told(TEXT);
    expect(texts()).toEqual(['Tea', 'Origins', 'China', 'Kinds', 'Green', 'Black']);
    expect(joins()).toEqual([
      'Tea>Origins',
      'Origins>China',
      'Tea>Kinds',
      'Kinds>Green',
      'Kinds>Black',
    ]);
  });
  test('has the forms of the brackets', () => {
    const all = told(
      'mindmap\n  a((A))\n    b[B]\n    c(C)\n    d))D((\n    e)E(\n    f{{F}}\n    G',
    );
    expect(['A', 'B', 'D', 'E', 'F'].map((name) => all.shape(name).shape)).toEqual([
      'ellipse',
      'rectangle',
      'cloud',
      'cloud',
      'hexagon',
    ]);
    expect(['B', 'C', 'G'].map((name) => all.shape(name).look.rounded)).toEqual([
      false,
      true,
      true,
    ]);
  });
  test('lies on both sides of the middle, and nothing on anything', () => {
    const all = told('mindmap\n  M\n    a\n      a1\n      a2\n    b\n    c\n      c1\n    d');
    const boxes = ideasOn(all).map(({ box }) => box);
    const middle = all.shape('M').box;
    const isLeft = boxes.filter(({ x }) => x < middle.x);
    expect(isLeft.length).toBeGreaterThan(1);
    expect(isLeft.length).toBeLessThan(boxes.length - 2);
    const touching = boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .filter(
          (b) =>
            a.x < b.x + b.width &&
            b.x < a.x + a.width &&
            a.y < b.y + b.height &&
            b.y < a.y + a.height,
        ),
    );
    expect(touching).toEqual([]);
  });
  test.each([
    ['two that begin at the left', 'mindmap\n  a\n  b', 3],
    ['a bracket that is not closed', 'mindmap\n  a\n    b[B', 3],
    ['a picture of nothing', 'mindmap\n  ::icon(x)', 2],
  ])('cannot be made of %s', (_, text, line) => {
    const failed = (() => {
      try {
        return diagramFromText(text);
      } catch (error) {
        return error;
      }
    })();
    expect(failed).toBeInstanceOf(DiagramError);
    expect(failed instanceof DiagramError ? failed.line : 0).toBe(line);
  });
});

test.each([...MINDS, TEXT])('nothing is written anew in %j', (text) => {
  expect(told(text).text()).toBe(text);
});

describe('what is changed on the page', () => {
  test('is another text, in the same brackets', () => {
    expect(after((all) => write(all, 'Tea', 'Coffee'))).toBe(TEXT.replace('Tea', 'Coffee'));
    expect(after((all) => write(all, 'China', 'Yunnan'))).toBe(TEXT.replace('China', 'Yunnan'));
    expect(after((all) => write(all, 'Kinds', 'a [b]'))).toBe(TEXT.replace('Kinds', '"a [b]"'));
  });
  test('is one more, below the others that come from the same', () => {
    expect(after((all) => grow(all, 'Kinds', 'White'))).toBe(`${TEXT}\n      [White]`);
    expect(after((all) => grow(all, 'China', 'Yunnan', 'cloud'))).toContain(
      '::icon(fa fa-leaf)\n        ))Yunnan((\n',
    );
  });
  test('is one that goes, and its picture with it', () => {
    const remove = (name: string) => (all: Told) => {
      all.editor.edit((page) => removed(page, [all.shape(name).id]));
    };
    expect(after(remove('Black'))).toBe(TEXT.replace('\n      Black', ''));
    expect(after(remove('China'))).toBe(
      TEXT.replace('\n      China\n      ::icon(fa fa-leaf)', ''),
    );
  });
  test('is one that comes from another now', () => {
    const text = after((all) => {
      const { id } = all.line('Kinds', 'Green');
      const from = endAt(all.shape('Origins').id);
      all.editor.edit((page) => withLine(page, [id], { from }));
    });
    expect(text).toBe(
      // It stood higher than the other one that is there
      TEXT.replace('\n      Green', '').replace('Origins', 'Origins\n      Green'),
    );
  });
  test('is another form', () => {
    const text = after((all) => {
      all.editor.edit((page) => withLook(page, [all.shape('Kinds').id], { rounded: true }));
    });
    expect(text).toBe(TEXT.replace('b[Kinds]', 'b(Kinds)'));
  });
  test('stays on the page where the text has no words for it', () => {
    const all = told(TEXT);
    const far = newShape('note', all.editor.layer(), { x: 2000, y: 0, width: 80, height: 40 });
    all.editor.edit((page) => inserted(page, [{ ...far, text: richOf('far') }]));
    const second = newLine(
      NO_THING,
      endAt(all.shape('China').id),
      endAt(all.shape('Black').id),
      'around',
    );
    all.editor.edit((page) => inserted(page, [{ ...second, parent: all.shape('Tea').parent }]));
    expect(all.text()).toBe(TEXT);
    expect(all.lines()).toHaveLength(6);
  });
});

/** The shapes that hang together with the most others, by what they say. */
function largest(all: Told): number {
  const heads = new Map(ideasOn(all).map(({ id }) => [id, id]));
  const headOf = (id: string): string => {
    const head = heads.get(thingId(id)) ?? id;
    return head === id ? id : headOf(head);
  };
  all.lines().forEach(({ from, to }) => {
    if (heads.has(thingId(from.thing ?? '')) && heads.has(thingId(to.thing ?? '')))
      heads.set(thingId(headOf(from.thing ?? '')), thingId(headOf(to.thing ?? '')));
  });
  const counts = Map.groupBy(heads.keys(), headOf);
  return Math.max(...[...counts.values()].map((one) => one.length));
}
test('whatever is changed, the text says the same as the page', () => {
  const ways = (all: Told): string[] =>
    all.lines().map(({ from, to }) => {
      const said = (id: string | undefined): string =>
        plain(all.things().find((one) => one.id === id)?.text ?? []).trim();
      return [said(from.thing), said(to.thing)].toSorted().join(' > ');
    });
  mindEdits(({ page, text }) => {
    const read = open(diagramFromText(text));
    const own = ideasOn(page).map((shape: Shape) => saidBy(shape));
    expect(ideasOn(read)).toHaveLength(largest(page));
    ideasOn(read).forEach((shape) => {
      expect(own).toContain(saidBy(shape));
    });
    const drawn = ways(page);
    ways(read).forEach((way) => {
      expect(drawn).toContain(way);
    });
  });
});
