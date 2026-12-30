/** What a change costs goes by how long the text is, and not by that times itself. Counted, as times differ. */
import { expect, spyOn, test } from 'bun:test';

import { scopeOf } from '../src/editor/tellingScope';
import { newId } from '../src/id';
import { scribed } from '../src/written/scribe';
import { told } from './toldEditor';

const shop = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const leads = i === 0 ? '' : ` REFERENCES t${String(i - 1)}(id)`;
    return `CREATE TABLE t${String(i)} (\n  id INTEGER PRIMARY KEY,\n  other INTEGER${leads},\n  name TEXT NOT NULL\n);`;
  }).join('\n');

/** How often SQL is taken apart to write that of so many tables again. */
function readings(count: number): number {
  const { editor } = told(shop(count));
  const page = editor.page();
  const group = page.things.find(
    (thing) => thing.kind === 'shape' && thing.told?.text !== undefined,
  );
  if (group?.kind !== 'shape') throw new Error('no group');
  const scope = scopeOf(page, group);
  const spy = spyOn(String.prototype, 'matchAll');
  try {
    const next = scribed(group.told?.text ?? '', scope, { route: 'around', layer: group.id });
    expect(next?.text).toBe(shop(count));
    return spy.mock.calls.length;
  } finally {
    spy.mockRestore();
  }
}

test('the SQL of four times as many tables is about four times the work', () => {
  const [few, many] = [readings(10), readings(40)];
  expect(few).toBeGreaterThan(0);
  expect(many / few).toBeLessThan(5);
});

test('ids stay different from each other, however many are made', () => {
  const ids = Array.from({ length: 5000 }, newId);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.filter((id) => !/^[A-Za-z\d]{12}$/u.test(id))).toEqual([]);
});
