/** What is changed at the work, the frames and the notes of a sequence diagram, as its text says it. */
import { describe, expect, test } from 'bun:test';

import { inserted, withLine } from '../src/editor/edits';
import { newShape } from '../src/file/fresh';
import { endAt, richOf } from '../src/model';
import { thingId } from './ids';
import { after, change, formsOf, heightOf, lineOf, remove, send, write } from './sequencePage';

describe('work', () => {
  const TEXT = '  A->>+B: ask\n  B->>B: think\n  B-->>-A: say';
  test('stays when its message goes', () => {
    expect(after(TEXT, (all) => remove(all, lineOf(all, 'ask').id))).toBe(
      '  participant A\n  participant B\n  activate B\n  B->>B: think\n  B-->>-A: say',
    );
  });
  test('goes with the messages that end at it, and leaves the others', () => {
    expect(after(TEXT, (all) => remove(all, formsOf(all, 'rectangle')[0]?.id))).toBe(
      '  participant A\n  participant B',
    );
    const apart = '  A->>B: ask\n  activate B\n  B->>A: say\n  deactivate B';
    const text = after(apart, (all) => {
      const [bar] = formsOf(all, 'rectangle');
      const life = all.shape('B').id;
      // Its messages end at the line below it then
      all.editor.edit((page) =>
        withLine(
          page,
          all.lines().flatMap(({ id, from }) => (from.thing === bar?.id ? [id] : [])),
          { from: endAt(life, { x: 0.5, y: 0.6 }) },
        ),
      );
      remove(all, bar?.id);
    });
    expect(text).toBe('  A->>B: ask\n  B->>A: say');
  });
});

describe('frames and notes', () => {
  const TEXT = [
    '  A->>B: one',
    '  alt found',
    '    B->>A: two',
    '  else gone',
    '    B-xA: three',
    '    Note right of B: sad',
    '  end',
    '  A->>B: four',
  ].join('\n');
  test('have other words', () => {
    expect(after(TEXT, (all) => write(all, all.shape('[gone]').id, '[lost]'))).toBe(
      TEXT.replace('gone', 'lost'),
    );
    expect(after(TEXT, (all) => write(all, all.shape('alt').id, 'par'))).toBe(
      TEXT.replace('alt', 'par').replace('else', 'and'),
    );
    expect(after(TEXT, (all) => write(all, all.shape('sad').id, 'glad\nnow'))).toBe(
      TEXT.replace('sad', 'glad<br>now'),
    );
  });
  test('a frame goes, and what is in it stays', () => {
    expect(after(TEXT, (all) => remove(all, all.shape('alt').id))).toBe(
      '  A->>B: one\n    B->>A: two\n    B-xA: three\n    Note right of B: sad\n  A->>B: four',
    );
  });
  test('a message that is drawn in a frame is told there', () => {
    const text = after(TEXT, (all) => {
      send(all, ['A', 'B'], heightOf(all, 'two') + 0.01, 'new');
    });
    expect(text).toBe(TEXT.replace('two\n', 'two\n    A->>B: new\n'));
  });
  test('a frame that is drawn around messages', () => {
    const text = after('  A->>B: one\n  B->>A: two\n  A->>B: three', (all) => {
      const { box, parent } = all.shape('A');
      const at = (name: string): number => box.y + heightOf(all, name) * box.height;
      const [top, bottom] = [at('one') + 5, at('two') + 5];
      const frame = newShape('umlFrame', thingId(parent ?? ''), {
        ...box,
        y: top,
        width: 400,
        height: bottom - top,
      });
      all.editor.edit((page) => inserted(page, [{ ...frame, text: richOf('Loop') }]));
    });
    expect(text).toBe(
      '  A->>B: one\n  loop\n    B->>A: two\n  end\n  A->>B: three'.replace('    B', '  B'),
    );
  });
  test('a note goes to the other side, and a new one comes', () => {
    const moved = after(TEXT, (all) => {
      change(all, all.shape('sad').id, (one) => ({ ...one, box: { ...one.box, x: -200 } }));
    });
    expect(moved).toBe(TEXT.replace('right of B', 'left of A'));
    const added = after('  A->>B: one', (all) => {
      const { box, parent } = all.shape('B');
      const place = { x: box.x + box.width + 5, y: box.y + box.height - 10, width: 80, height: 30 };
      const note = newShape('note', thingId(parent ?? ''), place);
      all.editor.edit((page) => inserted(page, [{ ...note, text: richOf('New') }]));
    });
    expect(added).toBe('  A->>B: one\n  Note right of B: New');
  });
});
