/** The tool as an AI has it: one file, that is run in a folder with drawings. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { linkTo } from '@meguri-dev/app/link';

import { buildCli } from '../build';

let home: string;
let tool: string;
beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'meguri-tool-'));
  tool = await buildCli(join(home, 'tool'));
  await run('git', 'init', '-q', '.');
}, 120_000);
afterAll(() => rm(home, { recursive: true, force: true }));

/** Runs a program in the folder: what it said, what went wrong, and how it ended. */
async function run(...command: string[]): Promise<{ out: string; wrong: string; code: number }> {
  const program = Bun.spawn(command, { cwd: home, stdout: 'pipe', stderr: 'pipe' });
  const [out, wrong] = await Promise.all([
    new Response(program.stdout).text(),
    new Response(program.stderr).text(),
  ]);
  return { out: out.trim(), wrong: wrong.trim(), code: await program.exited };
}
const meguri = (...args: string[]) => run(process.execPath, tool, ...args);
const read = (name: string): Promise<string> => Bun.file(join(home, name)).text();
const put = (name: string, text: string): Promise<number> => Bun.write(join(home, name), text);

const box = (id: string, text: string) => ({ id, kind: 'shape', shape: 'rectangle', text });
const drawn = (first = 'One'): string =>
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      {
        id: 'p',
        name: 'Shop',
        things: [box('a', first), box('b', 'Two'), { id: 'l', kind: 'line', from: 'a', to: 'b' }],
      },
      { id: 'q', name: 'Later', things: [box('z', 'Last')] },
    ],
  });

test('a drawing without places gets them, and is fine then', async () => {
  await put('short.megu', drawn());
  expect(await meguri('tidy', 'short.megu', '-o', 'new/tidy.megu')).toEqual({
    out: 'short.megu: fine\nwrote new/tidy.megu',
    wrong: '',
    code: 0,
  });
  expect(await meguri('check', 'new/tidy.megu')).toMatchObject({ code: 0 });
  expect(await read('new/tidy.megu')).toContain('"box"');
});

test('a broken one is not written, and the tool says where it is wrong', async () => {
  await put('broken.megu', drawn().replace('"rectangle"', '"nothing"'));
  const { out, code } = await meguri('tidy', 'broken.megu', '-o', 'not.megu');
  expect(out).toContain('nothing');
  expect(out).toEndWith('not.megu was not written');
  expect(code).toBe(1);
  expect(await Bun.file(join(home, 'not.megu')).exists()).toBe(false);
});

test('a picture shows the page, or the things that are asked for', async () => {
  await put('seen.megu', drawn());
  expect(await meguri('draw', 'seen.megu', '--page', 'Later', '-o', 'later.svg')).toMatchObject({
    out: 'later.svg (page 2 of 2)',
    code: 0,
  });
  expect(await read('later.svg')).toContain('Last');
  await meguri('draw', 'seen.megu', '--only', 'a', '-o', 'one.svg');
  expect(await read('one.svg')).toContain('One');
  expect(await read('one.svg')).not.toContain('Two');
  await meguri('draw', 'seen.megu');
  const png = await Bun.file(join(home, 'seen.png')).bytes();
  expect(new TextDecoder().decode(png.slice(1, 4))).toBe('PNG');
  expect(await meguri('draw', 'seen.megu', '--page', 'None')).toMatchObject({
    wrong: 'no page “None”. There are Shop, Later',
    code: 1,
  });
  expect(await meguri('draw', 'seen.megu', '--only', 'a,x', '-o', 'x.svg')).toMatchObject({
    wrong: 'there is no x on this page',
    code: 1,
  });
});

test('what has changed since a commit is told, and shown on a page', async () => {
  await put('kept.megu', drawn());
  await run('git', 'add', 'kept.megu');
  await run('git', '-c', 'user.name=a', '-c', 'user.email=a@a', 'commit', '-qm', 'A drawing');
  expect(await meguri('changes', 'kept.megu')).toMatchObject({ out: 'nothing has changed' });
  await put('kept.megu', drawn('First'));
  expect(await meguri('changes', 'kept.megu')).toMatchObject({
    out: '[Shop]\n~ a “First”: text',
    code: 0,
  });
  expect(await meguri('page', 'kept.megu', '-o', 'kept.html', '--since', 'HEAD')).toMatchObject({
    out: 'kept.html',
    code: 0,
  });
  const [, inside = ''] = /id="drawing">(.*?)<\/script>/su.exec(await read('kept.html')) ?? [];
  const told = JSON.parse(inside) as { facts: string; earlier: string };
  expect(told.facts).toContain('First');
  expect(told.earlier).toContain('One');
});

test('a remark is answered and settled', async () => {
  await put('talk.megu', drawn());
  const { out } = await meguri('comment', 'talk.megu', 'z', 'Why', 'so?', '--page', 'Later');
  const [, id = ''] = /^comment (\S+)$/u.exec(out) ?? [];
  const { out: open } = await meguri('comments', 'talk.megu');
  expect(open).toContain('AI: Why so?');
  await meguri('answer', 'talk.megu', id, 'It is cheaper', '--by', 'Ann', '--done');
  expect(await meguri('comments', 'talk.megu')).toMatchObject({
    out: 'there are no open comments',
  });
  expect(await read('talk.megu')).toContain('It is cheaper');
  await meguri('comment', 'talk.megu', 'a', 'One shop', '--as', 'decision');
  const { out: decided } = await meguri('decisions', 'talk.megu');
  expect(decided).toContain('One shop');
  expect(await meguri('comment', 'talk.megu', 'a', 'x', '--as', 'wish')).toMatchObject({ code: 1 });
});

test('a drawing goes to a person as a link and comes back', async () => {
  await put('sent.megu', drawn());
  const { out: link } = await meguri('link', 'sent.megu');
  expect(link).toStartWith('https://aozame-io.github.io/meguri/app/#drawing=');
  expect(await meguri('take', `see ${link}).`, '-o', 'back.megu')).toMatchObject({ code: 0 });
  expect(await read('back.megu')).toContain('"One"');
});

test.each([
  [
    'cut off',
    async () => {
      const link = await linkTo('https://a.b/', { name: 'a', text: '{}' });
      return link.slice(0, -9);
    },
  ],
  ['of a newer form', () => Promise.resolve('https://a.b/#drawing=9.abc')],
])('a link that is %s is told in one line', async (_, link) => {
  const { out, wrong, code } = await meguri('take', await link(), '-o', 'none.megu');
  expect(wrong).toMatch(/^the link is [^\n]+$/u);
  expect([out, code]).toEqual(['', 1]);
});

test('without a command that it knows it says what there is', async () => {
  const { out, code } = await meguri('dance');
  expect(out).toContain('meguri guide');
  expect(code).toBe(1);
  expect(await meguri('--help')).toMatchObject({ code: 0 });
  expect(await meguri('check')).toMatchObject({ wrong: 'name a file', code: 1 });
  expect(await meguri('check', 'a.megu', '--quick')).toMatchObject({ out: '', code: 1 });
});
