/** What was not saved when the app ended. */
import { beforeEach, describe, expect, test } from 'bun:test';

import { readDrawio, writeDiagram } from 'meguri/preact';

import { flush, setupDom } from '../../../tests/dom';
import type { Draft, Drafts } from '../src/drafts';
import { createSession, type Session } from '../src/session';
import { wordsIn } from '../src/words';
import { drawing, fakeFile, type FakeFile } from './fakes';

setupDom();

let session: Session;
const launched = async (file: FakeFile): Promise<void> => {
  session.launch(file);
  await flush();
};
const editTo = async (text: string): Promise<void> => {
  session.edit(await readDrawio(drawing(text)));
};

describe('where the browser may end the app at any time', () => {
  const kept: { draft: Draft | undefined } = { draft: undefined };
  const drafts: Drafts = {
    read: async () => kept.draft,
    async write(draft) {
      kept.draft = draft;
    },
  };
  beforeEach(() => {
    kept.draft = undefined;
    session = createSession(wordsIn('en'), { drafts });
  });

  test('what was not saved is there again, and still not saved', async () => {
    await launched(fakeFile('plan.drawio', drawing('One')));
    await editTo('Two');
    session.keep();
    const next = createSession(wordsIn('en'), { drafts });
    await next.restore();
    expect(next.state()).toMatchObject({ name: 'plan.drawio', edited: true });
    expect(writeDiagram(next.state().opened, 'drawio')).toContain('value="Two"');
  });
  test('and is saved to the file that it comes from, unless that was changed since', async () => {
    const file = fakeFile('plan.drawio', drawing('One'));
    await launched(file);
    await editTo('Two');
    session.keep();
    const next = createSession(wordsIn('en'), { drafts });
    await next.restore();
    file.changed = 9;
    await next.save();
    expect(next.state().question?.kind).toBe('overwrite');
    next.answer(true);
    await flush();
    expect(file.text).toContain('value="Two"');
    expect(next.state().edited).toBe(false);
  });
  test('nothing is kept once it is saved, or thrown away', async () => {
    const file = fakeFile('plan.drawio', drawing('One'));
    await launched(file);
    await editTo('Two');
    session.keep();
    expect(kept.draft).toBeDefined();
    await session.save();
    expect(kept.draft).toBeUndefined();
    await editTo('Three');
    session.keep();
    session.create();
    session.answer(true);
    expect(kept.draft).toBeUndefined();
  });
  test('a file of a newer version is left for that', async () => {
    kept.draft = { name: 'plan.megu', text: '{"type":"meguri","version":999,"pages":[]}' };
    await session.restore();
    expect(session.state().edited).toBe(false);
    expect(kept.draft).toBeDefined();
  });
});
