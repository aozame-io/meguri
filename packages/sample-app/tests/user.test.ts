/** Who uses the app, and what they can approve. */
import { beforeAll, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Organization } from '../src/store';

setupDom();
/** It looks for the language of the page, so it comes after it. */
const load = () => import('../src/user');
let user: Awaited<ReturnType<typeof load>>;
beforeAll(async () => {
  user = await load();
});

const all: Organization = {
  units: [
    { id: 'top', name: 'All' },
    { id: 'sales', name: 'Sales', parent: 'top' },
    { id: 'east', name: 'East', parent: 'sales' },
  ],
  members: [
    { id: 'a', name: 'Ann', unit: 'top', title: 'Director' },
    { id: 'b', name: 'Ben', unit: 'sales' },
    { id: 'c', name: 'Cho', unit: 'east' },
    { id: 'd', name: 'Dan' },
  ],
};

test('a name can be that of a person, a title or a unit with those in it', () => {
  const who = (name: string): string[] => user.peopleOf(all, name).map(({ id }) => id);
  expect(who('Ben')).toEqual(['b']);
  expect(who('Director')).toEqual(['a']);
  expect(who('Sales')).toEqual(['b', 'c']);
  expect(who('Nobody')).toEqual([]);
});

test('somebody is always there, unless there are no people', () => {
  expect(user.userIn(all, 'c')?.name).toBe('Cho');
  // Nobody was chosen, or they are gone
  expect(user.userIn(all, undefined)?.name).toBe('Ann');
  expect(user.userIn(all, 'gone')?.name).toBe('Ann');
  expect(user.userIn({ units: [], members: [] }, 'a')).toBeUndefined();
});

test('what is for a name is for those that it stands for', () => {
  const [ann, ben] = all.members;
  expect(user.isFor(all, ann, 'Director')).toBe(true);
  expect(user.isFor(all, ben, 'Director')).toBe(false);
  expect(user.isFor(all, ben, '')).toBe(true);
  expect(user.isFor(all, ben, 'Nobody')).toBe(true);
  expect([...user.namesNear(all, ben)]).toEqual(['Sales', 'East', 'Ben', 'Cho']);
  expect([...user.namesNear(all, all.members[3])]).toEqual(['Dan']);
});
