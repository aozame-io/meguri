/** The app takes the editor as any other app would, by its public names, so that it could be moved to a repository of its own. */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

const APP = join(import.meta.dir, '..');
const IMPORTED = /\b(?:from|import)\s*\(?\s*'(?<path>[^'\n]+)'/gu;
const PUBLIC = new Set(['meguri/preact', 'meguri/math', '@meguri-dev/aws-icons']);
/** The words of one language alone cannot be had from the editor yet. */
const NOT_YET = ['oneLanguage.ts: ../meguri/src/languages'];

test('it imports its own files, and the editor only by its public names', async () => {
  const all = await Array.fromAsync(new Bun.Glob('**/*.{ts,tsx}').scan({ cwd: APP }));
  const files = all.filter((file) => !/^(?:tests|node_modules)\//u.test(file));
  expect(files).toContain('build.ts');
  expect(files).toContain('src/app.tsx');
  const found = await Promise.all(
    files.map(async (file) => {
      const text = await Bun.file(join(APP, file)).text();
      return Array.from(text.matchAll(IMPORTED), ({ groups }) => ({
        file,
        path: groups?.['path'] ?? '',
      }));
    }),
  );
  expect(found.flat().some(({ path }) => path === 'meguri/preact')).toBe(true);
  const outside = found.flat().filter(({ file, path }) => {
    if (path.startsWith('.')) return !join(APP, file, '..', path).startsWith(`${APP}/`);
    return /^(?:@meguri-dev|meguri)(?:\/|$)/u.test(path) && !PUBLIC.has(path);
  });
  expect(outside.map(({ file, path }) => `${file}: ${path}`)).toEqual(NOT_YET);
});
