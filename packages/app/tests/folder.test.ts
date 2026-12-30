/** A folder of the computer, below the drawings of the app. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { startPwa } from '@okeru/pwa';
import { readDrawio } from 'meguri/preact';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { App, type AppProps } from '../src/app';
import { filesIn, knownIn, lookAt } from '../src/folder';
import { platform } from '../src/platform';
import { createSession } from '../src/session';
import type { Session } from '../src/sessionState';
import { wordsIn } from '../src/words';
import { drawing, fakeDisk, fakeFile, fakeFolder, fakeShelf, type FakeFolder } from './fakes';

setupDom();

const MERMAID = '# Plan\n\n```mermaid\ngraph TD\n  a --> b\n```\n';
let folder: FakeFolder;
const plan = () => fakeFile('plan.drawio', drawing('One'));
beforeEach(() => {
  folder = fakeFolder('Work', [
    fakeFolder('docs', [
      fakeFile('flow.md', MERMAID),
      fakeFile('words.md', 'Only words'),
      fakeFile('10.megu', '{}'),
      fakeFile('9.drawio', drawing('Nine')),
    ]),
    fakeFolder('.git', [plan()]),
    fakeFolder('node_modules', [plan()]),
    fakeFile('data.xml', '<x/>'),
    fakeFile('photo.png', ''),
    plan(),
  ]);
});

describe('looking for drawings', () => {
  test('goes into the folders within, those outside of them first', async () => {
    const files = await filesIn(folder);
    expect(files.map(({ path }) => path)).toEqual([
      'plan.drawio',
      'docs/9.drawio',
      'docs/10.megu',
      'docs/flow.md',
      'docs/words.md',
    ]);
  });

  test('stops where somebody chose a whole disk', async () => {
    const many = Array.from({ length: 700 }, (_, at) => fakeFile(`${String(at)}.megu`, ''));
    expect(await filesIn(fakeFolder('Disk', many))).toHaveLength(500);
  });

  test('shows the words of Markdown without a diagram, and keeps a file that cannot be read', async () => {
    const files = await filesIn(folder);
    const seen = await Promise.all(files.map(lookAt));
    const of = (path: string) => seen.find((file) => file.path === path);
    expect(of('plan.drawio')?.picture).toContain('One');
    expect(of('docs/flow.md')?.picture).toStartWith('<svg');
    expect(of('docs/words.md')?.picture).toContain('Only words');
    expect(of('docs/10.megu')).toMatchObject({ isDrawing: true, picture: undefined });
  });

  test('finds texts that a drawing is made of', async () => {
    const files = await filesIn(
      fakeFolder('Work', [
        fakeFile('schema.sql', 'CREATE TABLE users (id bigint);'),
        fakeFile(
          'schema.ts',
          "import { pgTable } from 'drizzle-orm/pg-core';\nexport const teams = pgTable('teams', { id: integer() });",
        ),
        fakeFile('other.schema.ts', 'export const schema = 1;'),
        fakeFile('fill.sql', 'INSERT INTO users VALUES (1);'),
        fakeFile('flow.mmd', 'graph TD\n  a --> b'),
      ]),
    );
    const seen = await Promise.all(files.map(lookAt));
    const names = seen.filter(({ isDrawing }) => isDrawing).map(({ path }) => path);
    expect(names).toEqual(['flow.mmd', 'schema.sql', 'schema.ts']);
    expect(seen.find(({ path }) => path === 'schema.sql')?.picture).toContain('users');
  });

  test('sees a file again only when it has changed', async () => {
    const file = plan();
    const at = { path: 'seen/plan.drawio', handle: file };
    await lookAt(at);
    file.text = drawing('Two');
    const before = await lookAt(at);
    expect(before.picture).toContain('One');
    file.changed += 1;
    const after = await lookAt(at);
    expect(after.picture).toContain('Two');
  });

  test('knows which files the app has in its own list', async () => {
    const inside = folder.inside.at(-1);
    if (inside === undefined || 'inside' in inside) throw new Error('no file');
    const entry = { used: 1, name: 'plan.drawio', picture: undefined, unsaved: false };
    const mine = { ...entry, id: 'a', place: { handle: inside, changed: 1 } };
    const other = { ...entry, id: 'b', place: { handle: plan(), changed: 1 } };
    const known = await knownIn(folder, [mine, other, { ...entry, id: 'c', place: undefined }]);
    expect([...known]).toEqual([['plan.drawio', mine]]);
  });
});

describe('in the list', () => {
  let session: Session;
  beforeEach(async () => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      value: 600,
      configurable: true,
    });
    HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
    platform().showDirectoryPicker = async () => folder;
    const words = wordsIn('en');
    const shelf = fakeShelf(fakeDisk());
    session = createSession(words, shelf);
    draw<AppProps>(App, { language: 'en', words, session, shelf, pwa: startPwa() });
    await flush();
    session.list();
    await waitFor(() => document.title.startsWith('Drawings'));
  });
  afterEach(() => {
    clear();
    delete platform().showDirectoryPicker;
  });
  const press = async (text: string): Promise<void> => {
    all('main button')
      .find((el) => el.textContent === text)
      ?.click();
    await flush();
  };
  const cards = (): string[] => all('main section li').map((el) => el.textContent);

  test('its drawings are there, and one that is opened is shown with its changes', async () => {
    await press('Open a folder');
    await waitFor(() => cards().length === 5);
    expect(one('main section h2').textContent).toBe('Work');
    expect(cards()).toEqual([
      'plan.drawio',
      '9.drawiodocs',
      '10.megudocs',
      'flow.mddocs',
      'words.mddocs',
    ]);
    all('main section li button')[0]?.click();
    await waitFor(() => document.title.startsWith('plan.drawio'));
    session.edit(await readDrawio(drawing('Two')));
    session.list();
    await waitFor(() => cards()[0]?.includes('Edited') === true);
    // Once in the folder, and not in the list of the app too
    expect(all('main li')).toHaveLength(5);
    all('main section li button')[0]?.click();
    await waitFor(() => document.title.startsWith('• plan.drawio'));
    expect(JSON.stringify(session.state().opened)).toContain('Two');
  });

  test('is closed again', async () => {
    await press('Open a folder');
    await waitFor(() => cards().length === 5);
    await press('Close the folder');
    await waitFor(() => all('main section').length === 0);
  });

  test('says when there is nothing in it, or when the browser refuses', async () => {
    folder.inside = [];
    await press('Open a folder');
    await waitFor(() => one('main section').textContent.includes('There is no drawing'));
    platform().showDirectoryPicker = async () => {
      throw new DOMException('no', 'SecurityError');
    };
    await press('Open another');
    await waitFor(() => all('[data-notice][role="alert"]').length === 1);
  });
});
