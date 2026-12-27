/** The app is to move to a repository of its own, so it takes only what anybody can install. */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

const PACKAGES = new Set([
  'meguri/preact',
  'preact',
  'preact/hooks',
  '@najimu/ui/preact',
  '@najimu/organization/preact',
  '@najimu/icons/preact',
]);
const STYLES = new Set(['@najimu/ui/styles.css', '@najimu/organization/styles.css']);

test('it imports its own files, and the packages by their public names', async () => {
  const src = join(import.meta.dir, '../src');
  const files = await Array.fromAsync(new Bun.Glob('**/*.{ts,tsx}').scan({ cwd: src }));
  expect(files).toContain('main.tsx');
  const others = await Promise.all(
    files.map(async (file) => {
      const text = await Bun.file(join(src, file)).text();
      const named = [...text.matchAll(/(?:from|import)\s*\(?\s*'(?<name>[^']+)'/gu)];
      return named
        .map(({ groups }) => groups?.['name'] ?? '')
        .filter((name) => !PACKAGES.has(name) && !STYLES.has(name) && !name.startsWith('./'));
    }),
  );
  expect(others.flat()).toEqual([]);
});
