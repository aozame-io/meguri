/**
 * The type declarations of a package for npm, written by Bun: one file for each source file. pack.ts here and in
 * `packages/meguri` put them in the package.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';

type Asked = {
  /** The folder of the sources. The declarations lie in the same folders below it. */
  root: string;
  /** What the package gives, below `root`. */
  entries: readonly string[];
  /** What stays an import, for the app installs it. */
  external: readonly string[];
  /** Which side of `imports` in package.json is read. */
  condition?: string;
  /** Written by hand, for what is no script. */
  files?: readonly string[];
};

const IMPORTED = /(?:\bfrom |\bimport |\bimport\()['"](?<path>\.[^'"]+)\.js['"]/gu;

/** The entries and all they lead to. The rest says nothing to an app, and Bun writes one for every source it has read. */
function used(all: ReadonlyMap<string, string>, entries: readonly string[]): Map<string, string> {
  const found = new Map<string, string>();
  const add = (path: string): void => {
    if (found.has(path)) return;
    const text = all.get(path);
    if (text === undefined) throw new Error(`no declarations: ${path}`);
    found.set(path, text);
    Array.from(text.matchAll(IMPORTED), ({ groups }) => groups?.['path'] ?? '').forEach((to) => {
      add(join(path, '..', `${to}.d.ts`));
    });
  };
  entries.forEach((entry) => {
    add(entry.replace(/\.tsx?$/u, '.d.ts'));
  });
  return found;
}

/** The path below `root` → the text. */
export async function declarations(asked: Asked): Promise<Map<string, string>> {
  const { root, entries, external, condition, files = [] } = asked;
  const temp = await mkdtemp(join(tmpdir(), 'meguri-types-'));
  const tsconfig = join(temp, 'tsconfig.json');
  try {
    // Not the one of the repository: for declarations Bun 1.5.0 does not take over what a tsconfig.json `extends`
    await Bun.write(
      tsconfig,
      JSON.stringify({
        compilerOptions: {
          target: 'ESNext',
          lib: ['ESNext', 'DOM', 'DOM.Iterable'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          exactOptionalPropertyTypes: true,
          skipLibCheck: true,
          types: [],
          ...(condition === undefined ? {} : { customConditions: [condition] }),
        },
        files,
      }),
    );
    const { outputs } = await Bun.build({
      entrypoints: entries.map((entry) => join(root, entry)),
      root,
      dts: true,
      tsconfig,
      external: [...external],
      ...(condition === undefined ? {} : { conditions: [condition] }),
    });
    const written = await Promise.all(
      outputs
        .filter(({ kind }) => kind === 'declaration')
        .map(async (file): Promise<[string, string]> => [normalize(file.path), await file.text()]),
    );
    return used(new Map(written), entries);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

/** Into `outdir`, in place of those of the last time. */
export async function writeDeclarations(
  outdir: string,
  written: ReadonlyMap<string, string>,
): Promise<void> {
  await rm(outdir, { recursive: true, force: true });
  await Promise.all(Array.from(written, ([path, text]) => Bun.write(join(outdir, path), text)));
}
