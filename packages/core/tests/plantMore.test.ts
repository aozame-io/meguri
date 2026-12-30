/** Plans, data, the C4 model and the first activity diagrams of PlantUML. */
import { describe, expect, test } from 'bun:test';

import { plain } from '../src/model';
import { readGantt } from '../src/plant/gantt';
import { failing, joins, named, shapes, uml } from './writtenThings';

describe('plans', () => {
  const plan = (text: string) => readGantt(`@startgantt\n${text}`);
  const daysOf = (text: string) => plan(text).bars.map(({ name, from, to }) => [name, from, to]);
  test('one after the other, by days, weeks and dates', () => {
    expect(
      daysOf(`Project starts 2026-01-05
        [Design] lasts 5 days
        then [Build] lasts 1 week and 2 days
        [Test] starts 2 days after [Build]'s end and lasts 3 days
        [Ship] happens at [Test]'s end
        [Talk] starts 2026-01-07 and ends 2026-01-08`),
    ).toEqual([
      ['Design', 0, 5],
      ['Build', 5, 14],
      ['Test', 16, 19],
      ['Ship', 19, 19],
      ['Talk', 2, 4],
    ]);
  });
  test('closed days do not count', () => {
    const text = `Project starts the 2026-01-08
      saturday are closed
      sunday are closed
      [A] lasts 4 days
      [B] lasts 1 day
      [A] -> [B]`;
    expect(daysOf(text)).toEqual([
      ['A', 0, 6],
      ['B', 6, 7],
    ]);
    expect(plan(text).joins).toEqual([['A', 'B']]);
  });
  test('rows with their names, sections, what is done and colors', () => {
    const text = `@startgantt\n-- First --\n[A] lasts 4 days and is 50% completed\n[A] is colored in Lavender/Red\n[B] starts at [A]'s end\n@endgantt`;
    const all = shapes(text);
    const said = new Set(all.map((one) => plain(one.text)));
    expect(['First', 'A', 'B', '1', '3'].filter((one) => !said.has(one))).toEqual([]);
    expect(all.some(({ look }) => look.fill === 'lavender' && look.stroke === 'red')).toBe(true);
    expect(joins(text)).toHaveLength(1);
  });
  test('what is not known is told with its line', () => {
    expect(failing('@startgantt\n[A] lasts 2 days\n[A] sings\n@endgantt').line).toBe(3);
  });
});

test('data as tables', () => {
  const wanted = ['name: Ann', 'tags', 'home'];
  const json = `@startjson\n#highlight "name"\n{"name":"Ann","tags":["a",true],"home":{"city":null}}\n@endjson`;
  const yaml = `@startyaml\nname: Ann # not this\ntags:\n  - a\n  - true\nhome:\n  city: ~\n@endyaml`;
  [json, yaml].forEach((text) => {
    const said = shapes(text).map((one) => plain(one.text));
    expect(said).toEqual(['{ }', ...wanted, 'tags', 'a', '☑ true', 'home', 'city: ␀']);
    expect(joins(text)).toEqual(['tags [] tags', 'home [] home']);
  });
  const list = '@startyaml\n- name: a\n  size: 1\n- name: b\n@endyaml';
  expect(shapes(list).map((one) => plain(one.text))).toContain('size: 1');
  expect(failing('@startjson\n{a\n@endjson').message).toContain('JSON');
});

test('the C4 model', () => {
  const text = uml(`!include <C4/C4_Container>
    LAYOUT_WITH_LEGEND()
    Person(user, "Customer", "Buys things")
    System_Boundary(shop, "Shop") {
      Container(app, "Web, app", "React", "Shows what there is")
      ContainerDb(db, "Database", $techn="PostgreSQL")
    }
    System_Ext(mail, "Mail")
    Rel(user, app, "Uses", "HTTPS")
    Rel_Back(app, db, "Rows")
    BiRel(app, mail, "Sends")`);
  const all = shapes(text);
  expect(named(all, 'Customer\n[Person]\nBuys things').look.fill).toBe('#0b4884');
  expect(named(all, 'Web, app\n[Container: React]\nShows what there is')).toBeDefined();
  expect(named(all, 'Database\n[Container: PostgreSQL]').shape).toBe('cylinder');
  expect(named(all, 'Shop [System]').container).toBe(true);
  expect(joins(text).map((one) => one.replaceAll('\n', ' '))).toEqual([
    'Customer [Person] Buys things [Uses [HTTPS]] Web, app [Container: React] Shows what there is',
    'Database [Container: PostgreSQL] [Rows] Web, app [Container: React] Shows what there is',
    'Web, app [Container: React] Shows what there is [Sends] Mail [Software System]',
  ]);
});

test('the first kind of activity diagram', () => {
  const text = uml(`(*) --> "Look
    twice" as look
    if "Ready?" then
      -->[yes] "Go"
      --> ===B1===
    else
      -right->[no] look
    endif
    ===B1=== --> (*)`);
  expect(joins(text)).toEqual([
    ' [] Look\ntwice',
    'Look\ntwice [] Ready?',
    'Ready? [yes] Go',
    'Go [] ',
    'Ready? [no] Look\ntwice',
    ' [] ',
  ]);
});
