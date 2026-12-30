/** A drawing that was made from a text follows it. */
import { expect, test } from 'bun:test';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { writeDiagram } from '@meguri-dev/core';

import { followed, opened } from '../src/files';

const USERS =
  'CREATE TABLE teams (id int PRIMARY KEY);\nCREATE TABLE users (id int PRIMARY KEY, team_id int REFERENCES teams(id));\n';

test('the places and ids stay when the SQL changes', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'meguri-'));
  const [sql, out] = [join(folder, 'a.sql'), join(folder, 'a.megu')];
  await Bun.write(sql, USERS);
  expect(await followed(sql, out)).toBeUndefined();
  const first = await opened(sql);
  // As the app does it when somebody drags the table
  const text = writeDiagram(first, 'json');
  await Bun.write(
    out,
    text.replace(
      /("shape":"swimlane","box":)\[[^,]+,[^,]+(?=[^\]]*\],"text":"users")/u,
      '$1[700,300',
    ),
  );
  const moved = await opened(out);
  await Bun.write(sql, `${USERS}CREATE TABLE posts (id int, user_id int REFERENCES users(id));\n`);
  const again = await followed(sql, out);
  const next = again?.pages[0]?.things ?? [];
  const before = moved.pages[0]?.things.find((one) => one.told?.key === 'users');
  const users = next.find((one) => one.told?.key === 'users');
  expect(users).toBeDefined();
  expect(users?.id).toBe(before?.id);
  expect(users?.kind === 'shape' && users.box.x).toBe(700);
  // Beside the table that it is joined with
  const posts = next.find((one) => one.told?.key === 'posts');
  expect(posts?.kind === 'shape' && posts.box.x).toBeGreaterThan(700);
});
