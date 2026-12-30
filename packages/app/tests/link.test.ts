/** A drawing in a link: it comes out as it went in, and nothing in a link can harm what the reader has. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

import { fontFrom, fontTable } from '@meguri-dev/core';
import { startPwa } from '@okeru/pwa';
import { readDrawio } from 'meguri/preact';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { App, type AppProps } from '../src/app';
import { CUT, hasDrawing, linkTo, LONGEST, pageOf, readLink } from '../src/link';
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

test('a link opens the app where it is, and from a window without an address the public one', () => {
  const PUBLIC = 'https://aozame-io.github.io/meguri/app/';
  const from = (address: string): string => pageOf(new URL(address));
  expect(from(PAGE)).toBe(PAGE);
  expect(from('http://localhost:4567/')).toBe('http://localhost:4567/');
  expect(from('okeru://localhost/index.html')).toBe(PUBLIC);
  expect(from('https://okeru.localhost/')).toBe(PUBLIC);
});

describe('the window that makes one', () => {
  let session: Session;
  /** What cannot be made small. */
  const noise = (length: number): string =>
    Array.from({ length: Math.ceil(length / 36) }, () => crypto.randomUUID()).join('');
  const shown = async (text: string): Promise<string> => {
    session.edit(await readDrawio(drawing(text)));
    session.rename('Plan');
    await flush();
    const button = all('main button').find((el) => el.textContent === 'Share');
    button?.click();
    await waitFor(() => all('dialog[open]').some((el) => /large|Copy/u.test(el.textContent)));
    return one('dialog[open]').textContent;
  };
  const link = (): string => {
    const field = one('dialog[open] input');
    return field instanceof HTMLInputElement ? field.value : '';
  };
  beforeEach(async () => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      value: 600,
      configurable: true,
    });
    HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
    const words = wordsIn('en');
    const shelf = fakeShelf(fakeDisk());
    session = createSession(words, shelf);
    await session.start();
    draw<AppProps>(App, { language: 'en', words, session, shelf, pwa: startPwa() });
  });
  afterEach(clear);

  /** What the page may do with the clipboard. */
  const clipboard = (write: (items: readonly ClipboardItem[]) => Promise<void>): void => {
    Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true });
  };

  test('copies the link at once', async () => {
    const written: string[] = [];
    clipboard(async ([item]) => {
      const text = await item?.getType('text/plain');
      written.push((await text?.text()) ?? '');
    });
    await shown('Now');
    await waitFor(() => one('dialog[open]').textContent.includes('The link is copied'));
    expect(written).toEqual([link()]);
  });

  test('does not say so where that is not allowed: the button is still there', async () => {
    clipboard(() => Promise.reject(new DOMException('no', 'NotAllowedError')));
    const text = await shown('Now');
    await flush();
    expect(text).toContain('Copy the link');
    expect(one('dialog[open]').textContent).not.toContain('The link is copied');
  });

  test('gives the link to the other apps of a phone, and only there', async () => {
    const send = (): HTMLElement | undefined =>
      all('dialog[open] button').find((el) => el.textContent === 'Send with another app');
    await shown('Now');
    expect(send()).toBeUndefined();
    session.lay(undefined);
    await flush();
    const sent: ShareData[] = [];
    const share = (data: ShareData): Promise<void> => {
      sent.push(data);
      return Promise.reject(new DOMException('closed', 'AbortError'));
    };
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const { matchMedia } = globalThis;
    globalThis.matchMedia = (query) =>
      Object.defineProperty(matchMedia(query), 'matches', { value: query.includes('coarse') });
    try {
      await shown('Now');
      send()?.click();
      await flush();
      expect(sent).toEqual([{ url: link() }]);
    } finally {
      globalThis.matchMedia = matchMedia;
      Reflect.deleteProperty(navigator, 'share');
    }
  });

  test('has the drawing as it is now, and says who can see it', async () => {
    expect(await shown('Now')).toContain('everyone who has the link can see it');
    const { name, file } = await readLink(new URL(link()).hash);
    expect(name).toBe('Plan');
    expect(await file.text()).toContain('Now');
    expect(one('dialog[open]').textContent).not.toContain('This link is long');
  });

  test('takes only the letters of a font along, and says which one may not go', async () => {
    const path = await Bun.resolve(
      '@expo-google-fonts/arimo/400Regular/Arimo_400Regular.ttf',
      join(import.meta.dir, '../../cli'),
    );
    const bytes = await Bun.file(path).bytes();
    const table = fontTable(bytes, 'OS/2');
    const share = async (signs: number): Promise<string> => {
      table?.view.setUint16(table.at + 8, signs);
      const font = await fontFrom(new Blob([bytes]));
      if (font === undefined) throw new Error('no font');
      const style = `style="fontFamily=${font.family};" vertex=`;
      const diagram = await readDrawio(drawing('Now').replace('vertex=', style));
      session.edit({ ...diagram, fonts: [font] });
      await flush();
      all('main button')
        .find((el) => el.textContent === 'Share')
        ?.click();
      await waitFor(() => all('dialog[open]').some((el) => el.textContent.includes('Copy')));
      return one('dialog[open]').textContent;
    };
    expect(await share(0)).not.toContain('Not in the link');
    const { file } = await readLink(new URL(link()).hash);
    expect(await file.text()).toContain('data:font');
    session.lay(undefined);
    await flush();
    expect(await share(2)).toContain('Not in the link: Arimo');
  });

  test('a long one says that it may be cut off', async () => {
    expect(await shown(noise(8000))).toContain('This link is long');
    expect(link().length).toBeWithin(CUT, LONGEST);
  });

  test('one that is too long is not given: a file is better', async () => {
    expect(await shown(noise(120_000))).toContain('too large for a link');
    expect(all('dialog[open] input')).toHaveLength(0);
    expect(all('dialog[open] button').map((el) => el.textContent)).toContain('Save as a file');
  });
});

describe('in the app', () => {
  let disk: FakeDisk;
  let session: Session;
  const follow = async (hash: string): Promise<void> => {
    await session.follow(hash);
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
