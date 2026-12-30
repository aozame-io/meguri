/** A drawing in a link: it comes out as it went in, and nothing in a link can harm what the reader has. */
import { beforeEach, describe, expect, test } from 'bun:test';

import { readDrawio } from 'meguri/preact';

import { flush, setupDom } from '../../../tests/dom';
import { hasDrawing, linkTo, readLink } from '../src/link';
import { createSession } from '../src/session';
import type { Session } from '../src/sessionState';
import { wordsIn } from '../src/words';
import { drawing, fakeDisk, fakeShelf, type FakeDisk } from './fakes';

setupDom();

const PAGE = 'https://a.example/app/';
const hashOf = async (text: string, name?: string): Promise<string> =>
  new URL(await linkTo(PAGE, { text, name })).hash;

describe('the link', () => {
  test('has all of the drawing behind the #, and nothing before it', async () => {
    const link = await linkTo(`${PAGE}?a=1#old`, { text: drawing('図 ✨'), name: '計画.drawio' });
    expect(link).toStartWith(`${PAGE}?a=1#drawing=1.`);
    const { hash } = new URL(link);
    expect(hash).toMatch(/^#drawing=1\.[\w-]+$/u);
    expect(hasDrawing(hash)).toBeTrue();
    const { name, file, place } = await readLink(hash);
    expect([name, place]).toEqual(['計画.drawio', undefined]);
    expect(await file.text()).toBe(drawing('図 ✨'));
  });

  test('a mark of the message around it does no harm', async () => {
    const { file } = await readLink(`${await hashOf('text')}).`);
    expect(await file.text()).toBe('text');
  });

  test('of a name, only what can be read is taken', async () => {
    const { name } = await readLink(await hashOf('text', `a\u202E\n${'b'.repeat(500)}`));
    expect(name).toBe(`a${'b'.repeat(199)}`);
    const { name: none } = await readLink(await hashOf('text'));
    expect(none).toBe('');
  });

  test('one that is cut off, changed or not ours is told apart', async () => {
    const whole = await hashOf(drawing('One'));
    const changed = `${whole.slice(0, 60)}${whole[60] === 'A' ? 'B' : 'A'}${whole.slice(61)}`;
    const wrong = [whole.slice(0, -20), changed, '#drawing=', '#drawing=1.', '#drawing=%00'];
    const isNewer = await Promise.all(
      wrong.map(async (hash) => {
        try {
          await readLink(hash);
          return 'opened';
        } catch (error) {
          return error instanceof Error && 'isNewer' in error ? error.isNewer : error;
        }
      }),
    );
    expect(isNewer).toEqual(wrong.map(() => false));
    await expect(readLink('#drawing=2.abc')).rejects.toMatchObject({ isNewer: true });
    expect(hasDrawing('#top')).toBeFalse();
  });

  test('one that would fill the memory is not opened', async () => {
    const hash = await hashOf(' '.repeat(60_000_000));
    expect(hash.length).toBeLessThan(100_000);
    await expect(readLink(hash)).rejects.toMatchObject({ isNewer: false });
  });
});

describe('in the app', () => {
  let disk: FakeDisk;
  let session: Session;
  const follow = async (hash: string): Promise<void> => {
    session.follow(hash);
    await Bun.sleep(20);
    await flush();
  };
  beforeEach(async () => {
    disk = fakeDisk();
    session = createSession(wordsIn('en'), fakeShelf(disk));
    await session.start();
    session.edit(await readDrawio(drawing('Mine')));
    await session.keep();
  });

  test('it takes the place of nothing, and is kept with the first change', async () => {
    const mine = session.state().current;
    await follow(await hashOf(drawing('Yours'), 'plan.drawio'));
    expect(session.state()).toMatchObject({
      fromLink: true,
      name: 'plan.drawio',
      current: undefined,
      edited: false,
      inFile: false,
    });
    expect(JSON.stringify(session.state().opened)).toContain('Yours');
    await session.keep();
    expect([...disk.texts.keys()]).toEqual([mine ?? '']);
    session.edit(await readDrawio(drawing('Changed')));
    await session.keep();
    expect(session.state().current).not.toBe(mine);
    expect(disk.texts.get(mine ?? '')).toContain('Mine');
    expect(disk.texts.size).toBe(2);
    session.create();
    await flush();
    expect(session.state().fromLink).toBeFalse();
  });

  test('a link that is not whole leaves the drawing that is open', async () => {
    const { current } = session.state();
    await follow('#drawing=1.abc');
    expect(session.state()).toMatchObject({ failed: 'badLink', current, fromLink: false });
    await follow('#drawing=9.abc');
    expect(session.state()).toMatchObject({ failed: 'newer', current });
    await follow(await hashOf('no drawing'));
    expect(session.state()).toMatchObject({ failed: 'notOpened', current });
  });
});
