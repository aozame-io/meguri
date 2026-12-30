/** What the browser has kept, checked as it is read: what does not fit is left out, and takes nothing else with it. */
import { expect, test } from 'bun:test';

import {
  CopyOf,
  DraftOf,
  EntryOf,
  FileOf,
  fitting,
  fittingOf,
  PackedOf,
  VersionOf,
} from '../src/checked';
import { fakeFile } from './fakes';

const handle = fakeFile('a.megu', '');

test('a drawing in the list stays as it was kept, with what a later version added', () => {
  const entry = {
    id: 'a',
    name: undefined,
    used: 5,
    picture: '<svg/>',
    place: { handle, changed: 1 },
    unsaved: true,
    pinned: 7,
  };
  expect(fitting(EntryOf, entry)).toEqual(entry);
  expect(fitting(EntryOf, { id: 'a', used: 5 })).toMatchObject({
    id: 'a',
    used: 5,
    unsaved: false,
  });
});
test('a part of it that is damaged does not take the drawing out of the list', () => {
  const damaged = { id: 'a', name: 7, used: Number.NaN, picture: {}, place: { handle: 'x' } };
  const found = fitting(EntryOf, damaged);
  expect(found).toMatchObject({ id: 'a', used: 0, unsaved: false });
  expect([found?.name, found?.picture, found?.place]).toEqual([undefined, undefined, undefined]);
  expect(fitting(EntryOf, { used: 1 })).toBeUndefined();
});
test('a file is something that can be read, from whatever window it is', () => {
  expect(fittingOf(FileOf, [handle, {}, null, { name: 'b' }])).toEqual([handle]);
  expect(fittingOf(FileOf, undefined)).toBeUndefined();
});
test('an earlier state says when it was and how large it is, or it is none', () => {
  expect(fitting(VersionOf, 'id 12.5 300 cut')).toEqual({
    key: 'id 12.5 300 cut',
    time: 12.5,
    size: 300,
    reason: 'cut',
  });
  expect(fitting(VersionOf, 'id 12 300 -')?.reason).toBeUndefined();
  expect(fitting(VersionOf, 'id twelve 300 -')).toBeUndefined();
  expect(fitting(VersionOf, 'id 12')).toBeUndefined();
  expect(fitting(PackedOf, { packed: new ArrayBuffer(2) })?.packed.byteLength).toBe(2);
  expect(fitting(PackedOf, { packed: 'no' })).toBeUndefined();
});
test('an old draft without a name has none', () => {
  expect(fitting(DraftOf, { text: 'a', name: 3 })?.name).toBeUndefined();
  expect(fitting(DraftOf, { name: 'a' })).toBeUndefined();
});
test('a kept catalog has an address, a name, and files', () => {
  const copy = {
    address: 'catalog:A',
    name: 'A',
    files: new Map([['index.json', new Blob(['{}'])]]),
  };
  expect(fitting(CopyOf, copy)).toEqual(copy);
  expect(fitting(CopyOf, { ...copy, files: {} })).toBeUndefined();
  expect(fitting(CopyOf, { ...copy, files: new Map([['index.json', '{}']]) })).toBeUndefined();
});
