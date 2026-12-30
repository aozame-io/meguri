/** What this package may import. Najimu and the frameworks would come to everyone who only shows a drawing. */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

const SRC = join(import.meta.dir, '../src');
const IMPORTED =
  /^(?:import|export)\b[^;'=]*'(?<path>[^'\n]+)';$|\bimport\('(?<loaded>[^'\n]+)'\)/gmu;

test('it imports only its own files, MathJax for the formulas, Valibot for what comes from outside, marked for talks, and resvg for pictures without a browser', async () => {
  const files = await Array.fromAsync(new Bun.Glob('**/*.{ts,tsx}').scan({ cwd: SRC }));
  expect(files.length).toBeGreaterThan(100);
  const found = await Promise.all(
    files.map(async (file) => {
      const text = await Bun.file(join(SRC, file)).text();
      return Array.from(text.matchAll(IMPORTED), ({ groups }) => ({
        file,
        path: groups?.['path'] ?? groups?.['loaded'] ?? '',
      }));
    }),
  );
  expect(found.flat().length).toBeGreaterThan(300);
  const outside = found.flat().filter(({ file, path }) => {
    if (path.startsWith('mathjax-full/')) return !file.startsWith('math/');
    if (path === 'valibot') return false;
    if (path === 'marked') return !file.startsWith('deck/');
    if (path === '@resvg/resvg-js') return file !== 'server/resvg.ts';
    return !path.startsWith('.') || !join(SRC, file, '..', path).startsWith(`${SRC}/`);
  });
  expect(outside).toEqual([]);
});
