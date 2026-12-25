/** It will move to another repository, so it may know nothing of this one. */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

const SRC = join(import.meta.dir, '../src');

test('it imports only its own files and what Bun has', async () => {
  const files = await Array.fromAsync(new Bun.Glob('**/*.ts').scan({ cwd: SRC }));
  const texts = await Promise.all(files.map((file) => Bun.file(join(SRC, file)).text()));
  const paths = texts.flatMap((text) =>
    Array.from(
      text.matchAll(/^import .* from '(?<path>[^']+)';$/gmu),
      (one) => one.groups?.['path'],
    ),
  );
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.filter((path) => !/^(?:node:|\.\/)/u.test(path ?? ''))).toEqual([]);
});
