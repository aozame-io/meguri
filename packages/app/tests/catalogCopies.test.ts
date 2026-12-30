/** Catalogs from the reader's computer: which of them take the place of another, and what is there at the next start. */
import { describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { BUILT, inFolder } from '../../core/tests/copySamples';
import { catalogCopies } from '../src/catalogCopies';
import { fakeStore } from './fakes';

setupDom();

const shop = inFolder('shop/');
/** Another catalog of that name, with none of its stories. */
const other = inFolder('other/', {
  ...BUILT,
  'index.json': (BUILT['index.json'] ?? '').replaceAll('--', '--other-'),
});

describe('a catalog that was taken in', () => {
  test('is there at the next start, and gone when it was removed', async () => {
    const kept = new Map<string, unknown>();
    const { catalog, isKept } = await catalogCopies(fakeStore(kept)).take(shop, []);
    expect(isKept).toBe(true);
    const next = catalogCopies(fakeStore(kept));
    const all = await next.all();
    expect(all.map(({ name, address }) => ({ name, address }))).toEqual([
      { name: 'Our & parts', address: catalog.address },
    ]);
    await next.drop(catalog.address);
    expect(await next.all()).toEqual([]);
  });

  test('takes the place of the same one, and stands beside another of that name', async () => {
    const kept = new Map<string, unknown>();
    const copies = catalogCopies(fakeStore(kept));
    const { catalog: first } = await copies.take(shop, []);
    const { catalog: again } = await copies.take(shop, [first]);
    expect(again.address).toBe(first.address);
    const { catalog: second } = await copies.take(other, [first]);
    expect(second.name).toBe('Our & parts 2');
    const { catalog: third } = await copies.take(other, [first, second]);
    expect(third.address).toBe(second.address);
    expect(kept.size).toBe(2);
  });

  test('is opened also where nothing can be kept, and what is broken there is passed over', async () => {
    const full = {
      ...fakeStore(new Map()),
      write: () => Promise.reject(new Error('the disk is full')),
    };
    const { catalog, isKept } = await catalogCopies(full).take(shop, []);
    expect(catalog.parts.length).toBeGreaterThan(0);
    expect(isKept).toBe(false);
    const broken = new Map<string, unknown>([['catalog:x', { name: 'x', files: 'none' }]]);
    expect(await catalogCopies(fakeStore(broken)).all()).toEqual([]);
    // It is left there: another version of the app may read it
    expect(broken.size).toBe(1);
    const none = { ...full, keys: () => Promise.reject(new Error('there is none')) };
    expect(await catalogCopies(none).all()).toEqual([]);
  });
});
