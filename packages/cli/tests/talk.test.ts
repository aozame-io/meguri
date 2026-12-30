/** Slides of a text, with what lies beside it. */
import { expect, test } from 'bun:test';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Diagram } from '@meguri-dev/core';

import { opened, save } from '../src/files';
import { talkIn } from '../src/talk';

const idsIn = ({ pages }: Diagram): string[] => pages.map(({ id }) => id);
const TALK = '# Split it?\n\n---\n\n## How\n\n![](plan.mmd)\n';

test('a diagram of another file comes along, and follows that file', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'meguri-'));
  const [text, out, plan] = ['talk.md', 'talk.megu', 'plan.mmd'].map((name) => join(folder, name));
  if (text === undefined || out === undefined || plan === undefined) throw new Error('three names');
  await Bun.write(text, TALK);
  await Bun.write(plan, 'flowchart LR\n  a[Shop] --> b[Stock]\n');
  await save(out, await talkIn(text, out));
  const first = await opened(out);
  expect(first.pages).toHaveLength(3);
  await Bun.write(plan, 'flowchart LR\n  a[Market] --> b[Stock]\n');
  await save(out, await talkIn(text, out));
  const next = await opened(out);
  expect(next.pages).toHaveLength(3);
  await Bun.write(text, '# Split it?\n');
  expect(idsIn(await talkIn(text, out))).toEqual(['slide-1']);
  const picture = next.pages[1]?.things.find(
    (one) => one.kind === 'shape' && one.shows !== undefined,
  );
  expect(picture?.kind === 'shape' && decodeURIComponent(picture.image ?? '')).toContain('Market');
});
test('what is not there, or lies elsewhere in the web, is told', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'meguri-'));
  const text = join(folder, 'talk.md');
  await Bun.write(text, TALK);
  await expect(talkIn(text, join(folder, 'a.megu'))).rejects.toThrow('plan.mmd');
  await Bun.write(text, '## A\n\n![](https://example.com/a.png)\n');
  await expect(talkIn(text, join(folder, 'a.megu'))).rejects.toThrow('beside the text');
});
