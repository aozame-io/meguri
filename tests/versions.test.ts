/** 同じ版を 2 か所に書いている所が、ずれていないか。片方だけ上げると、手元と CI で違うものが動く。 */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

import manifest from '../package.json' with { type: 'json' };
import core from '../packages/core/package.json' with { type: 'json' };
import editor from '../packages/meguri/package.json' with { type: 'json' };
import addon from '../packages/soroe-addon/package.json' with { type: 'json' };

const textOf = (path: string): Promise<string> =>
  Bun.file(join(import.meta.dir, '..', path)).text();

test('bun の版が mise.toml と package.json で同じ', async () => {
  const mise = await textOf('mise.toml');
  const version = /^bun = "(?<version>[^"]+)"$/mu.exec(mise)?.groups?.['version'];
  expect(manifest.packageManager).toBe(`bun@${String(version)}`);
  expect(manifest.devDependencies['@types/bun']).toBe(String(version));
});

test('mise の版が mise.toml と CI と公開で同じ', async () => {
  const [mise, ci, release] = await Promise.all([
    textOf('mise.toml'),
    textOf('.github/workflows/ci.yml'),
    textOf('.github/workflows/release.yml'),
  ]);
  const version = /^min_version = "(?<version>[^"]+)"$/mu.exec(mise)?.groups?.['version'];
  expect(ci).toContain(`version: ${String(version)}\n`);
  expect(release).toContain(`version: ${String(version)}\n`);
});

test('入れ方に書いた @najimu/ui の版が、エディターの求める版と同じ', async () => {
  const tested = editor.devDependencies['@najimu/ui'];
  // 試しの版は npm の latest ではないので、番号が要る。番号が無いと、peer と合わない版が入る
  const wanted = tested.includes('-') ? `@najimu/ui@${tested}` : '@najimu/ui';
  const docs = await Array.fromAsync(
    new Bun.Glob('docs/**/*.md').scan(join(import.meta.dir, '..')),
  );
  const pages = [...docs, 'packages/meguri/README.md', 'RELEASING.md'];
  const texts = await Promise.all(pages.map(textOf));
  const written = texts.flatMap((text) =>
    Array.from(text.matchAll(/bun add [^\n`]*?(?<ui>@najimu\/ui\S*)/gu), ({ groups }) =>
      groups?.['ui']?.replace(/`.*$/u, ''),
    ),
  );
  expect(written.length).toBeGreaterThan(0);
  expect(new Set(written)).toEqual(new Set([wanted]));
  const examples = await Promise.all(
    ['react', 'workflow'].map((name) => textOf(`examples/${name}/package.json`)),
  );
  examples.forEach((text) => {
    expect(text).toContain(`"@najimu/ui": "${tested}"`);
  });
});

test('npm に出す 3 つの版が同じ', () => {
  expect([editor.version, addon.version]).toEqual([core.version, core.version]);
});
