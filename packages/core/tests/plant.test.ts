/** Diagrams of PlantUML as diagrams. */
import { describe, expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { DiagramError } from '../src/file/error';
import { readDiagram } from '../src/file/open';
import { plain, type Line } from '../src/model';
import { failing, forms, joins, lines, named, shapes, uml } from './writtenThings';

const ends = ({ start, end, look }: Line): string =>
  `${start.head} ${end.head}${look.dash.length > 0 ? ' dashed' : ''}`;

describe('sequence diagrams', () => {
  test('players by their kinds, names and order', () => {
    expect(
      forms(
        uml(`actor "The customer" as C
          database Stock order 20
          participant S as "Shop"
          C -> Late : hi`),
      ),
    ).toEqual([
      'umlLifeline The customer',
      'person ',
      'umlLifeline Shop',
      'umlLifeline Late',
      'umlLifeline Stock',
      'cylinder ',
    ]);
  });
  test('messages both ways, with their heads', () => {
    const text = uml(`A -> B: one
      A <-- B : **two**
      A ->> B
      A -[#red]x B : lost
      A <-> B
      [-> A : in
      A ->] : out`);
    expect(joins(text)).toEqual([
      'A [one] B',
      'B [two] A',
      'A [] B',
      'A [lost] B',
      'A [] B',
      ' [in] A',
      'A [out] ',
    ]);
    expect(lines(text).map(ends)).toEqual([
      'none block',
      'none block dashed',
      'none open',
      'none cross',
      'block block',
      'none block',
      'none block',
    ]);
    expect(lines(text)[3]?.look.stroke).toBe(sure(Color, 'red'));
  });
  test('a return goes back to who asked', () => {
    const text = uml(`A -> B ++ : ask
      B -> C ++ : ask on
      return three
      return two`);
    // Between the bars of those who work, which say nothing
    expect(joins(text).slice(2)).toEqual([' [three] ', ' [two] A']);
  });
  test('one is made and goes with its messages', () => {
    const all = shapes(
      uml('A -> B : one\nA -> C ** : make\nC -> A : gone\ndestroy C\nA -> B : two'),
    );
    const [a, c] = [named(all, 'A'), named(all, 'C')];
    expect(c.box.y).toBeGreaterThan(a.box.y);
    expect(c.box.y + c.box.height).toBeLessThan(a.box.height);
    expect(all.find(({ shape }) => shape === 'umlDestroy')?.parent).toBe(c.id);
  });
  test('frames, dividers and notes', () => {
    const text = uml(`A -> B
      group My own [sometimes]
      A -> B
      end
      alt good
      A -> B
      else bad
      B -> A
      end
      == Later ==
      note left of A
        two
        lines
      end note
      ref over A, B : elsewhere`);
    expect(shapes(text).map(({ text: said }) => plain(said))).toEqual([
      'My own',
      'alt',
      '',
      'A',
      'B',
      '[sometimes]',
      '[good]',
      '[bad]',
      'Later',
      'two\nlines',
      'ref\nelsewhere',
    ]);
  });
});

describe('classes and what is around them', () => {
  test('classes with their members, by their parts', () => {
    const text = uml(`abstract class Animal<T> {
        +name : String
        {static} +count() : int
      }
      enum Size { SMALL; LARGE }
      class Dog extends Animal implements Pet #pink {
        bark()
        -- more --
        ~age
      }
      Dog : tail`);
    expect(shapes(text).map(({ text: said }) => plain(said))).toEqual([
      'Animal<T>',
      '+name : String',
      '',
      '+count() : int',
      '«enumeration»\nSize',
      'SMALL',
      'LARGE',
      'Dog',
      'bark()',
      '',
      'more',
      '~age',
      'tail',
      '«interface»\nPet',
    ]);
    expect(named(shapes(text), 'Dog').look.fill).toBe(sure(Color, 'pink'));
    expect(lines(text).map(ends)).toEqual(['block none', 'block none dashed']);
  });
  test('relations with all that stands on them', () => {
    const text = uml(`class A
      A "1" *-- "0..*" B : has >
      A <|-[#red,dashed]- C
      A ||--o{ D
      A ..> "Long name"
      A::field --> B`);
    expect(joins(text)).toEqual(['A [has] B', 'A [] C', 'A [] D', 'A [] Long name', 'A [] B']);
    expect(lines(text).map(ends)).toEqual([
      'diamond none',
      'block none dashed',
      'ERmandOne ERzeroToMany',
      'none open dashed',
      'none open',
    ]);
    expect(shapes(text).map(({ text: said }) => plain(said))).toContain('0..*');
  });
  test('a line up puts what it goes to above', () => {
    const all = shapes(uml('class A\nA -up-> B\nA -down-> C'));
    const y = (text: string): number => named(all, text).box.y;
    expect(y('B')).toBeLessThan(y('A'));
    expect(y('A')).toBeLessThan(y('C'));
  });
  test('use cases, components and what holds them', () => {
    const text = uml(`left to right direction
      actor "A guest" as g
      package Shop #eeeeee {
        (Buy) as buy
        [Web shop] as web
        () HTTP
        database "Orders" as db
      }
      cloud Net
      g --> buy
      :Clerk: --> (Look around)
      buy ..> web : <<uses>>
      [Web shop] --> db`);
    expect(forms(text)).toEqual([
      'swimlane Shop',
      'person A guest',
      'ellipse Buy',
      'module Web shop',
      'ellipse HTTP',
      'cylinder Orders',
      'cloud Net',
      'person Clerk',
      'ellipse Look around',
    ]);
    expect(joins(text)).toEqual([
      'A guest [] Buy',
      'Clerk [] Look around',
      'Buy [«uses»] Web shop',
      'Web shop [] Orders',
    ]);
    expect(shapes(text)[0]?.look.fill).toBe('#eeeeee');
  });
});

test('states in states, with what they say and their signs', () => {
  const text = uml(`[*] --> Idle
    Idle : waits
    state "Is it on?" as on <<choice>>
    Idle -right-> on
    on --> Busy : yes
    state Busy {
      [*] --> Reading
      --
      [*] --> Beating
    }
    Busy --> [*]
    note right of Idle : quiet`);
  expect(forms(text)).toEqual([
    'swimlane Busy',
    'ellipse ',
    'rectangle Idle\nwaits',
    'rhombus ',
    'ellipse ',
    'rectangle Reading',
    'ellipse ',
    'rectangle Beating',
    'doubleEllipse ',
    'note quiet',
  ]);
});

test('comments and looks are left out, and what is defined is put in', () => {
  const text = `Before it\n${uml(`' one line
    /' two
    lines '/
    !define SHOP Shop
    !$who = "Ann"
    skinparam class {
      BackgroundColor red
    }
    title Not drawn
    legend
      nor this
    endlegend
    $who -> SHOP : hi`)}after it`;
  expect(joins(text)).toEqual(['Ann [hi] Shop']);
});
test('a line that cannot be read is told by its number', () => {
  expect(failing(uml('A -> B\nwhat is this')).line).toBe(3);
  expect(failing(uml('class A {\n x\n}\n\nclass')).line).toBe(6);
  expect(failing(uml(''))).toBeInstanceOf(DiagramError);
});
test('a file has a page for each of its diagrams', async () => {
  const file = '@startuml First\nA -> B\n@enduml\n\n@startuml\n[a] --> [b]\n@enduml';
  const { pages } = await readDiagram(new Blob([file]));
  expect(pages.map(({ name }) => name)).toEqual(['First', 'Page-2']);
  expect(
    pages.flatMap(({ things }) => things.flatMap(({ told }) => told?.text ?? [])),
  ).toHaveLength(2);
});
