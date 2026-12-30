/** What a component asks its copies for: words, what is shown, other components in it, and places to fill. */
import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { guessed } from '../src/draw/text';
import type { Question } from '../src/editor/asking';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { inserted, patched, removed } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { plain, richOf, type Diagram, type Shape } from '../src/model';
import { familyOf, withInner } from '../src/shapes/place';
import { thingId, thingIds } from './ids';
import { drawing, get, made } from './stackSamples';

const says = (id: string, parent: ThingId, text: string, change: Partial<Shape> = {}): Shape =>
  made(thingId(id), [60, 20], { parent, text: richOf(text), ...change });
/** Two icons, and a card that has one of them, words, a badge and a place to fill in it. */
const THINGS: readonly Shape[] = [
  says('star', thingId('layer'), '★', { component: { name: 'Star' } }),
  says('heart', thingId('layer'), '♥', { component: { name: 'Heart' } }),
  made(thingId('card'), [300, 300], {
    parent: thingId('layer'),
    container: true,
    component: { name: 'Card' },
  }),
  says('title', thingId('card'), 'Title', { asks: { words: 'Heading' } }),
  says('one', thingId('card'), 'Go', { asks: { words: 'Label' } }),
  says('two', thingId('card'), 'Go', { asks: { words: 'Label' } }),
  says('badge', thingId('card'), 'New', { asks: { shown: 'Badge' } }),
  says('icon', thingId('card'), '★', {
    copyOf: thingId('star'),
    asks: { swap: 'Icon' },
  }),
  made(thingId('body'), [200, 100], {
    parent: thingId('card'),
    container: true,
    asks: { slot: true },
  }),
  says('filler', thingId('body'), 'Put something here'),
];
const open = (diagram: Diagram) => {
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const inside = (id: string): Shape[] => {
    const { things } = editor.page();
    const ids = withInner(familyOf(things), thingIds(id));
    return things.flatMap((one) =>
      one.kind === 'shape' && ids.has(one.id) && one.id !== id ? [one] : [],
    );
  };
  /** What it says in the copy, from the back to the front, with what is hidden in brackets. */
  const texts = (id: string): string[] =>
    inside(id).flatMap(({ text, hidden }) => {
      const said = plain(text);
      return said === '' ? [] : [hidden ? `(${said})` : said];
    });
  const ask = <Kind extends Question['kind']>(kind: Kind, name: string) => {
    const found = commands
      .questions()
      .find(
        (one): one is Extract<Question, { kind: Kind }> => one.kind === kind && one.name === name,
      );
    if (found === undefined) throw new Error(`no question ${name}`);
    return found;
  };
  return { editor, commands, inside, texts, ask };
};
/** With a copy of the card, that is chosen. */
const begin = () => {
  const all = open(drawing(THINGS));
  all.editor.select(thingIds('card'));
  all.commands.duplicate();
  const [copy = ''] = all.editor.selection();
  return { ...all, copy };
};
const FIRST = ['Title', 'Go', 'Go', 'New', '★', 'Put something here'];

describe('a component', () => {
  test('says what its parts can ask for', () => {
    const { editor, commands } = begin();
    const asked = (id: string) => {
      editor.select(thingIds(id));
      return commands.asks();
    };
    expect(asked('title')).toMatchObject({ asks: { words: 'Heading' }, kinds: ['words', 'shown'] });
    expect(asked('icon')?.kinds).toEqual(['words', 'shown', 'swap']);
    expect(asked('card')).toMatchObject({ kinds: ['words'], canBeSlot: false });
    expect(asked('body')).toMatchObject({ asks: { slot: true }, canBeSlot: true });
    editor.edit((page) => inserted(page, [says('alone', thingId('layer'), 'Alone')]));
    expect(asked('alone')).toBeUndefined();
    editor.select(thingIds('title', 'one'));
    expect(commands.asks()).toBeUndefined();
  });
  test('asks for something new, and no longer for something else', () => {
    const { editor, commands, copy } = begin();
    editor.select(thingIds('badge'));
    commands.askFor({ words: 'What it says' });
    commands.askFor({ shown: undefined });
    expect(get(editor.page(), 'badge').asks).toEqual({ words: 'What it says', shown: undefined });
    editor.select(thingIds(copy));
    expect(commands.questions().map(({ kind, name }) => `${kind} ${name}`)).toEqual([
      'words Heading',
      'words Label',
      'words What it says',
      'swap Icon',
    ]);
    editor.select(thingIds('badge'));
    commands.askFor({ words: undefined });
    expect(get(editor.page(), 'badge').asks).toBeUndefined();
  });
  test('explains itself, and its variants with it', () => {
    const { editor, commands, copy } = begin();
    editor.select(thingIds('card'));
    commands.addVariant('Wide', 'Default');
    const [wide = ''] = editor.selection();
    commands.describeComponent({ note: 'For the shop', site: 'https://example.com/card' });
    expect(get(editor.page(), 'card').component).toMatchObject({
      name: 'Card',
      note: 'For the shop',
    });
    expect(get(editor.page(), wide).component?.site).toBe('https://example.com/card');
    editor.select(thingIds(copy));
    expect(commands.component()).toMatchObject({
      kind: 'copy',
      note: 'For the shop',
      site: 'https://example.com/card',
    });
  });
});

describe('a copy', () => {
  test('answers with its own words, and those go to all that ask under one name', () => {
    const { editor, commands, texts, ask, copy } = begin();
    expect(ask('words', 'Label')).toMatchObject({ now: 'Go' });
    commands.sayInCopy(ask('words', 'Label').ids, 'Buy');
    commands.sayInCopy(ask('words', 'Heading').ids, 'Tea');
    expect(texts(copy)).toEqual(['Tea', 'Buy', 'Buy', ...FIRST.slice(3)]);
    expect(texts('card')).toEqual(FIRST);
    // What was not answered still follows the component
    editor.edit((page) => patched(page, ['badge'], (thing) => ({ ...thing, text: richOf('Hot') })));
    editor.edit((page) => patched(page, ['title'], (thing) => ({ ...thing, text: richOf('T') })));
    expect(texts(copy).slice(0, 4)).toEqual(['Tea', 'Buy', 'Buy', 'Hot']);
    editor.select(thingIds(copy));
    commands.resetCopy();
    expect(texts(copy)).toEqual(texts('card'));
  });
  test('shows and hides', () => {
    const { commands, texts, ask, copy } = begin();
    commands.showInCopy(ask('shown', 'Badge').ids, false);
    expect(ask('shown', 'Badge').now).toBe(false);
    expect(texts(copy)).toContain('(New)');
    expect(texts('card')).toContain('New');
  });
  test('is asked from whatever is chosen in it', () => {
    const { editor, commands, inside, copy } = begin();
    editor.select([thingId(inside(copy)[0]?.id ?? '')]);
    expect(commands.questions()).toHaveLength(4);
    editor.select(thingIds('title'));
    expect(commands.questions()).toEqual([]);
  });
  test('has another component where one can be exchanged, back and forth', () => {
    const { editor, commands, texts, ask, copy } = begin();
    const question = ask('swap', 'Icon');
    expect(question.now).toBe('star');
    expect(question.all.map(({ name }) => name)).toEqual(['Star', 'Heart', 'Card']);
    commands.swapInCopy(question.ids, 'heart');
    expect(ask('swap', 'Icon')).toMatchObject({ now: 'heart', ids: question.ids });
    expect(texts(copy)).toContain('♥');
    expect(texts('card')).toContain('★');
    // It follows the new one, and no longer the old one
    editor.edit((page) => patched(page, ['heart'], (thing) => ({ ...thing, text: richOf('♡') })));
    editor.edit((page) => patched(page, ['star'], (thing) => ({ ...thing, text: richOf('☆') })));
    expect(texts(copy)).toContain('♡');
    expect(texts('card')).toContain('☆');
    // A copy of the copy can still be asked
    editor.select(thingIds(copy));
    commands.duplicate();
    commands.swapInCopy(ask('swap', 'Icon').ids, 'star');
    expect(texts(editor.selection()[0] ?? '')).toContain('☆');
    editor.select(thingIds(copy));
    commands.resetCopy();
    expect(ask('swap', 'Icon').now).toBe('star');
    expect(texts(copy)).toEqual(texts('card'));
  });
  test('is not asked for what it does without', () => {
    const { editor, commands, inside, ask, copy } = begin();
    const badge = ask('shown', 'Badge').ids;
    editor.edit((page) => removed(page, badge));
    editor.select(thingIds(copy));
    expect(commands.questions().map(({ name }) => name)).toEqual(['Heading', 'Label', 'Icon']);
    expect(inside(copy)).toHaveLength(6);
  });
});

describe('a place that copies fill', () => {
  test('begins with what the component has there, and goes its own way from then on', () => {
    const { editor, texts, copy } = begin();
    expect(texts(copy)).toEqual(FIRST);
    editor.edit((page) =>
      patched(page, ['filler'], (thing) => ({ ...thing, text: richOf('Something else') })),
    );
    editor.edit((page) => inserted(page, [says('more', thingId('body'), 'More')]));
    expect(texts(copy)).toEqual(FIRST);
    editor.edit((page) => removed(page, thingIds('filler', 'more')));
    expect(texts(copy)).toEqual(FIRST);
  });
  test('keeps what was put into it, and the frame itself still follows', () => {
    const { editor, commands, inside, texts, copy } = begin();
    const place = inside(copy).find(({ copyOf }) => copyOf === 'body')?.id ?? '';
    const filler = inside(place)[0]?.id ?? '';
    editor.edit((page) =>
      removed(inserted(page, [says('mine', thingId(place), 'Mine')]), thingIds(filler)),
    );
    editor.edit((page) =>
      patched(page, ['body'], (thing) =>
        thing.kind === 'shape' ? { ...thing, look: { ...thing.look, fill: '#ff0000' } } : thing,
      ),
    );
    expect(texts(place)).toEqual(['Mine']);
    expect(get(editor.page(), place).look.fill).toBe('#ff0000');
    editor.select(thingIds(copy));
    commands.resetCopy();
    expect(texts(copy)).toEqual(FIRST);
  });
});

test.each(['json', 'drawio'] as const)(
  'a file (%s) keeps the questions and the answers',
  async (format) => {
    const { editor, commands, ask, texts, copy } = begin();
    editor.select(thingIds('title'));
    commands.askFor({ words: 'Über; "alles" = 見出し' });
    editor.select(thingIds('card'));
    commands.describeComponent({ note: 'Two\nlines; and = signs' });
    editor.select(thingIds(copy));
    commands.swapInCopy(ask('swap', 'Icon').ids, 'heart');
    commands.showInCopy(ask('shown', 'Badge').ids, false);
    const again = open(await readDiagram(writeDiagram(editor.diagram(), format)));
    expect(again.texts(copy)).toEqual(texts(copy));
    again.editor.select(thingIds(copy));
    expect(again.commands.questions()).toEqual(commands.questions());
    expect(again.commands.component()).toMatchObject({ note: 'Two\nlines; and = signs' });
    again.editor.select(thingIds('body'));
    expect(again.commands.asks()?.asks.slot).toBe(true);
  },
);
