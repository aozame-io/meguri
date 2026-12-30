/** The earlier states of a drawing: which ones are kept, for how long, and how one of them comes back. */
import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test';

import { startPwa } from '@okeru/pwa';
import { readDrawio } from 'meguri/preact';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { App, type AppProps } from '../src/app';
import { createRecorder, keptHistory, thinned, type History, type Version } from '../src/history';
import { createSession } from '../src/session';
import type { Session } from '../src/sessionState';
import { wordsIn } from '../src/words';
import { drawing, fakeDisk, fakeFile, fakeShelf, fakeStore, type FakeDisk } from './fakes';

setupDom();

const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000];
const NOW = Date.UTC(2026, 5, 15, 12);
afterEach(() => {
  setSystemTime();
});

const at = (time: number, more: Partial<Version> = {}): Version => ({
  key: String(time),
  time,
  reason: undefined,
  size: 10,
  ...more,
});
const every = (step: number, times: number, more?: Partial<Version>): Version[] =>
  Array.from({ length: times }, (_, i) => at(NOW - i * step, more));

describe('the older they are, the fewer stay', () => {
  test('all of an hour, then one of an hour, a day, a week', () => {
    expect(thinned(every(5 * MINUTE, 12), NOW)).toHaveLength(12);
    expect(thinned(every(20 * MINUTE, 72), NOW).length).toBeWithin(24, 30);
    expect(thinned(every(6 * HOUR, 120), NOW).length).toBeWithin(30, 37);
    expect(thinned(every(DAY, 365), NOW).length).toBeWithin(75, 82);
  });

  test('the last one of an hour is the one that stays, and one with a reason stays beside it', () => {
    const old = [at(NOW - 5 * HOUR), at(NOW - 5 * HOUR - 1), at(NOW - 5 * HOUR - 2)];
    const cut = at(NOW - 5 * HOUR - 3, { reason: 'cut' });
    const hour = [...old, cut].filter(({ time }) => time <= NOW - 5 * HOUR);
    expect(thinned(hour, NOW + 1)).toContain(cut);
  });

  test('there is a limit, but the last one always stays', () => {
    expect(thinned(every(1000, 300), NOW)).toHaveLength(100);
    expect(thinned(every(MINUTE, 5, { size: 9_000_000 }), NOW)).toHaveLength(2);
    expect(thinned(every(MINUTE, 5, { size: 90_000_000 }), NOW)).toHaveLength(1);
  });
});

describe('while a drawing is open', () => {
  let history: History;
  const told = (text: string) => ({ text, name: 'a.megu' });
  const kept = async (id = 'a'): Promise<string[]> => {
    const versions = await history.list(id);
    const texts = await Promise.all(versions.map(async ({ key }) => history.read(key)));
    return versions.map(({ reason }, i) => [texts[i]?.text, reason].filter(Boolean).join(' '));
  };
  const pass = (time: number): void => {
    setSystemTime(Date.now() + time);
  };
  beforeEach(() => {
    setSystemTime(NOW);
    history = keptHistory(fakeStore(new Map()));
  });

  test('two of the same moment have an order', async () => {
    const seen = createRecorder(history, 'a');
    await seen.note(told('1'), 1, true);
    await seen.note(told('2'), 1, true);
    await seen.note(told('3'), 1, true);
    expect(await kept()).toEqual(['3', '2', '1']);
  });

  test('its state is kept now and then, and when it is left', async () => {
    const seen = createRecorder(history, 'a');
    await seen.note(told('1'), 1, false);
    pass(MINUTE);
    await seen.note(told('2'), 2, false);
    expect(await kept()).toEqual(['1']);
    pass(MINUTE);
    await seen.note(told('3'), 3, false);
    expect(await kept()).toEqual(['3', '1']);
    pass(1000);
    await seen.note(told('4'), 4, true);
    await seen.note(told('4'), 4, true);
    expect(await kept()).toEqual(['4', '3', '1']);
    expect(await kept('b')).toEqual([]);
  });

  test('its first change keeps how it was when it was opened, once', async () => {
    const opened = { read: () => told('old'), count: 5, time: NOW - DAY };
    await createRecorder(history, 'a', opened).note(told('new'), 6, true);
    expect(await kept()).toEqual(['new', 'old']);
    pass(MINUTE);
    const again = { read: () => told('new'), count: 6, time: NOW };
    await createRecorder(history, 'a', again).note(told('newer'), 7, true);
    expect(await kept()).toEqual(['newer', 'new', 'old']);
  });

  test('before much is deleted, it is kept as it was with the most in it', async () => {
    const seen = createRecorder(history, 'a');
    await seen.note(told('few'), 4, false);
    pass(1000);
    await seen.note(told('all'), 20, false);
    pass(1000);
    await seen.note(told('one less'), 19, false);
    pass(1000);
    await seen.note(told('none'), 0, false);
    expect(await kept()).toEqual(['all cut', 'few']);
  });

  test('a disk that is full stops nothing', async () => {
    const broken = createRecorder(
      {
        ...history,
        add: async () => {
          throw new Error('full');
        },
      },
      'a',
    );
    await broken.note(told('1'), 1, true);
    await broken.before(told('2'));
    expect(await kept()).toEqual([]);
  });
});

describe('in the app', () => {
  let disk: FakeDisk;
  let session: Session;
  beforeEach(async () => {
    disk = fakeDisk();
    session = createSession(wordsIn('en'), fakeShelf(disk));
    await session.start();
  });
  const editTo = async (text: string): Promise<void> => {
    session.edit(await readDrawio(drawing(text)));
    await session.keep();
  };
  const textOf = (value: unknown): string => JSON.stringify(value);

  test('an earlier state comes back, and so does the one before it', async () => {
    await editTo('One');
    await editTo('Two');
    const { versions } = await session.past();
    expect(versions).toHaveLength(1);
    const [version] = versions;
    const was = await session.readVersion(version?.key ?? '');
    expect(textOf(was)).toContain('One');
    await session.restore(was);
    expect(textOf(session.state().opened)).toContain('One');
    expect([...disk.texts.values()].join('')).toContain('One');
    const after = await session.past();
    expect(textOf(await session.readVersion(after.versions[0]?.key ?? ''))).toContain('Two');
  });

  test('a file has a history here, and is itself written only when it is saved', async () => {
    const file = fakeFile('plan.drawio', drawing('Old'));
    session.launch(file);
    await flush();
    await session.keep();
    expect(disk.past.size).toBe(0);
    await editTo('New');
    const { versions } = await session.past();
    const was = await session.readVersion(versions[0]?.key ?? '');
    expect(textOf(was)).toContain('Old');
    await session.restore(was);
    expect(session.state()).toMatchObject({ name: 'plan.drawio', inFile: true });
    expect(file.text).toBe(drawing('Old'));
  });

  test('it goes away with its drawing', async () => {
    await editTo('One');
    await waitFor(() => disk.past.size > 0);
    await fakeShelf(disk).drop(session.state().current ?? '');
    expect(disk.past.size).toBe(0);
  });

  describe('its view', () => {
    const press = async (text: string): Promise<void> => {
      const found = () => all('main button').find((el) => el.textContent === text);
      // The bar is drawn when the editor is loaded
      await waitFor(() => found() !== undefined);
      found()?.click();
      await flush();
    };
    const view = 'section[aria-label="History"]';
    beforeEach(() => {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
        value: 800,
        configurable: true,
      });
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
        value: 600,
        configurable: true,
      });
      HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
      const words = wordsIn('en');
      const shelf = fakeShelf(disk);
      draw<AppProps>(App, { language: 'en', words, session, shelf, pwa: startPwa() });
    });
    afterEach(clear);

    test('shows a state, what changed since, and goes back to it', async () => {
      await editTo('One');
      await editTo('Two');
      await flush();
      await press('History');
      await waitFor(() => all(`${view} [data-thing="a"]`).length > 0);
      expect(all(`${view} nav[aria-label="History"] button`)).toHaveLength(1);
      expect(one(`${view} [data-thing="a"]`).textContent).toContain('One');
      all('[role="radio"], input[type="radio"]')
        .find((el) => el.closest('label')?.textContent === 'Changed since then')
        ?.click();
      await flush();
      await waitFor(() => all(`${view} section[aria-label="What has changed"]`).length > 0);
      // The drawing beside the list comes a moment later
      await waitFor(() => one(`${view} [data-thing="a"]`).textContent.includes('Two'));
      await press('Go back to this state');
      await waitFor(() => all(view).length === 0);
      expect(one('[data-thing="a"]').textContent).toContain('One');
    });

    test('says so when there is none yet, and lets the drawing be', async () => {
      await editTo('One');
      await flush();
      await press('History');
      await waitFor(() => all(view).some((el) => el.textContent.includes('No earlier states yet')));
      await press('Back to the drawing');
      expect(all(view)).toHaveLength(0);
      expect(all('[inert]')).toHaveLength(0);
    });
  });
});
