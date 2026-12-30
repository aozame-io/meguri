import { describe, expect, test } from 'bun:test';

import { NO_THING } from '../src/brands';
import { rehomed } from '../src/editor/containers';
import { removed, withLook, withText } from '../src/editor/edits';
import { plain, richOf, type Shape, type Thing } from '../src/model';
import { loadLate } from '../src/more/later';
import { diagramFromText } from '../src/written/fromText';
import { randomEdits } from './contextEdits';
import { open, told, type Told } from './toldEditor';

await loadLate();

/** What the boxes say, without what is added when a text is read. */
const bared = (texts: readonly string[]): string[] =>
  texts.map((text) => text.replaceAll(/\[(?:Software System|Person)\]|\s/gu, '')).toSorted();

/** What goes from where to where. One with a head at its beginning only goes the other way. */
const ways = ({ lines, things }: Told): string[] => {
  const said = (id: string | undefined): string =>
    plain(things().find((one) => one.id === id)?.text ?? []);
  return bared(
    lines().map(({ from, to, start, end }) => {
      const isBack = start.head !== 'none' && end.head === 'none';
      const ends = [said(from.thing), said(to.thing)];
      return (isBack ? ends.toReversed() : ends).join('>');
    }),
  );
};

const BANK = `C4Context
  title Bank
  Person(user, "Customer", "Buys things")
  Enterprise_Boundary(b0, "Bank") {
    System_Ext(mail, "E-mail", "Sends mail", "icon", "tag")
    %% The heart of it
    Boundary(b1, "Core", "group") {
      SystemDb(db, "Accounts")
      Rel(mail, db, "Reads", "JDBC")
    }
  }
  Rel(user, mail, "Uses")`;
const boxed = (page: Told, start: string): Shape => {
  const found = page.things().find((one) => plain(one.text).startsWith(start));
  if (found?.kind !== 'shape') throw new Error(`no box ${start}`);
  return found;
};
const say = ({ editor }: Told, thing: Thing | undefined, text: string): void => {
  editor.edit((page) => withText(page, thing?.id ?? NO_THING, richOf(text)));
};

describe('C4 diagrams of Mermaid', () => {
  test('boxes say what they are, what they are made with, and what they do', () => {
    const page = told(
      'C4Container\n  ContainerDb_Ext(a, "Data", "SQL", "Keeps all")\n  Person(b, "User")\n  BiRel(b, a, "Asks", "HTTPS")',
    );
    expect(page.texts()).toEqual(['Data\n[Container: SQL]\nKeeps all', 'User\n[Person]']);
    expect(page.lines().map((line) => plain(line.text))).toEqual(['Asks\n[HTTPS]']);
    expect(page.lines()[0]?.start.head).not.toBe('none');
    expect(boxed(page, 'Data').shape).toBe('cylinder');
  });
  test('all kinds are read, and names in the places of others', () => {
    const page = told(
      'C4Deployment\n  Deployment_Node(a, "Phone", "iOS")\n  {\n    Container(b, "App", $descr="Shows it", $techn="Swift")\n  }',
    );
    expect(page.texts()).toEqual(['Phone [iOS]', 'App\n[Container: Swift]\nShows it']);
  });
  test('the steps of a dynamic diagram have numbers, which are no part of what they say', () => {
    const page = told(
      'C4Dynamic\n  System(a, "A")\n  System(b, "B")\n  Rel(a, b, "Asks")\n  Rel(b, a, "Answers")',
    );
    expect(page.lines().map((line) => plain(line.text))).toEqual(['1: Asks', '2: Answers']);
    say(page, page.lines()[1], '2: Says no');
    expect(page.text()).toEndWith('Rel(a, b, "Asks")\n  Rel(b, a, "Says no")');
  });
  test('colors are read, also where they are told by names', () => {
    const page = told(
      'C4Context\n  System(a, "A")\n  System(b, "B")\n  Rel(a, b, "x")\n  UpdateElementStyle(a, "red", $borderColor="#123456")\n  UpdateRelStyle(a, b, $lineColor="blue")',
    );
    expect(boxed(page, 'A').look).toMatchObject({ fill: 'red', stroke: '#123456' });
    expect(page.lines()[0]?.look).toMatchObject({ stroke: 'blue' });
  });
  test('a relation with something that is not there is told with its line', () => {
    expect(() => diagramFromText('C4Context\n  System(a, "A")\n\n  Rel(a, q, "x")')).toThrow(
      'line 4 cannot be read',
    );
  });
});

describe('a C4 diagram keeps what somebody wrote', () => {
  test('a new name leaves the rest of its line and all others', () => {
    const page = told(BANK);
    say(page, boxed(page, 'E-mail'), 'Post\n[Software System]\nSends "all"');
    expect(page.text()).toBe(
      BANK.replace('"E-mail", "Sends mail"', '"Post", "Sends #quot;all#quot;"'),
    );
  });
  test('another kind, and what it is made with', () => {
    const page = told(BANK);
    say(page, boxed(page, 'Accounts'), 'Accounts\n[Container: SQL]\nKeeps all');
    say(page, page.lines()[1], 'Uses\n[HTTPS]');
    expect(page.text()).toContain('ContainerDb(db, "Accounts", "SQL", "Keeps all")');
    expect(page.text()).toContain('Rel(user, mail, "Uses", "HTTPS")');
    // It has the colors that it had
    expect(page.text()).toEndWith(
      'UpdateElementStyle(db, $bgColor="#1c6ab5", $borderColor="#1c6ab5")',
    );
  });
  test('a boundary is moved with all that is in it', () => {
    const page = told(BANK);
    page.editor.edit((one) => rehomed(one, [boxed(page, 'Core').id], undefined));
    expect(page.text()).toBe(`C4Context
  title Bank
  Person(user, "Customer", "Buys things")
  Enterprise_Boundary(b0, "Bank") {
    System_Ext(mail, "E-mail", "Sends mail", "icon", "tag")
  }
  Rel(user, mail, "Uses")
    %% The heart of it
    Boundary(b1, "Core", "group") {
      SystemDb(db, "Accounts")
      Rel(mail, db, "Reads", "JDBC")
    }`);
  });
  test('a box that goes into a boundary takes its statement with it', () => {
    const page = told(BANK);
    page.editor.edit((one) => rehomed(one, [boxed(page, 'Customer').id], boxed(page, 'Core').id));
    const own = '  Person(user, "Customer", "Buys things")\n';
    const [before = '', after = ''] = BANK.split(own);
    expect(page.text().replace(`    ${own}`, '')).toBe(before + after);
    expect(page.text()).toContain(`    ${own}    }`);
  });
  test('a box that moves keeps what is told behind its name', () => {
    const page = told(BANK);
    page.editor.edit((one) => rehomed(one, [boxed(page, 'E-mail').id], boxed(page, 'Core').id));
    expect(page.text()).toContain(
      'Rel(mail, db, "Reads", "JDBC")\n      System_Ext(mail, "E-mail", "Sends mail", "icon", "tag")',
    );
  });
  test('a boundary with nothing in it has a statement that changes nothing, as Mermaid wants it', () => {
    const page = told('C4Context\n  Boundary(a, "A") {\n    System(b, "B")\n  }\n  System(c, "C")');
    page.editor.edit((one) => rehomed(one, [boxed(page, 'B').id], undefined));
    expect(page.text()).toContain('Boundary(a, "A") {\n    UpdateElementStyle(a)\n  }');
    page.editor.edit((one) => rehomed(one, [boxed(page, 'C').id], boxed(page, 'A').id));
    expect(page.text()).toContain('Boundary(a, "A") {\n    System(c, "C")\n  }');
  });
  test('colors of the drawing have statements of their own', () => {
    const page = told(BANK);
    const [line] = page.lines();
    page.editor.edit((one) =>
      withLook(one, [boxed(page, 'Accounts').id, line?.id ?? NO_THING], { stroke: '#ff0000' }),
    );
    expect(page.text()).toBe(
      `${BANK}\n  UpdateElementStyle(db, $borderColor="#ff0000")\n  UpdateRelStyle(mail, db, $lineColor="#ff0000")`,
    );
    page.editor.edit((one) => removed(one, [boxed(page, 'Accounts').id]));
    expect(page.text()).not.toContain('db');
  });
});

describe('the text of a C4 diagram and its drawing, changed in turns', () => {
  test('any edits are told, and give the same drawing again', () => {
    randomEdits(({ page, text }) => {
      // Without anything but its title it cannot be drawn
      if (
        page
          .things()
          .every(
            (one) => one.kind !== 'shape' || one.shape === 'text' || one.told?.text !== undefined,
          )
      )
        return;
      const again = open(diagramFromText(text));
      expect(bared(again.texts())).toEqual(bared(page.texts()));
      expect(ways(again)).toEqual(ways(page));
      expect(again.lines()).toHaveLength(page.lines().length);
    });
  });
});
