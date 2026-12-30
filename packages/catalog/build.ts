import { join, resolve } from 'node:path';

const SAMPLE = join(import.meta.dir, '../soroe-addon/sample');

/**
 * Builds the catalog as it is published, with the sample of the addon for Soroe inside: a small catalog in which the
 * editor opens. The sidebar has both. `more` goes to `soroe build`.
 */
export async function buildPublished(outdir: string, more: readonly string[] = []): Promise<void> {
  const out = resolve(outdir);
  await Bun.$`bunx --bun soroe build --out ${out} ${more}`
    .cwd(import.meta.dir)
    .env({ ...process.env, MEGURI_WITH_SAMPLE: 'yes' });
  await Bun.$`bunx --bun soroe build --out ${join(out, 'soroe')}`.cwd(SAMPLE);
}

/** Builds the catalog into a folder, for the tests and for the tables of props in docs/ (scripts/docs.ts). */
export async function buildCatalog(outdir: string): Promise<void> {
  await Bun.$`bunx --bun soroe build --out ${outdir}`.cwd(import.meta.dir).quiet();
}

export type Prop = { required: boolean; description: string; type: { name: string; raw?: string } };

/** The props of the editor, as the docs page of the catalog has them. */
export async function propsIn(outdir: string): Promise<[name: string, prop: Prop][]> {
  type Docgen = {
    components: Record<string, { reactDocgenTypescript: { props: Record<string, Prop> } }>;
  };
  const file = Bun.file(`${outdir}/services/core/docgen/diagrams-diagrameditor.json`);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- soroe has just written it, in the version of package.json
  const { components } = (await file.json()) as Docgen;
  return Object.values(components).flatMap((component) =>
    Object.entries(component.reactDocgenTypescript.props),
  );
}

// `bun packages/catalog/build.ts <folder> [options of soroe build]`: for the preview of a pull request
if (import.meta.main) {
  const [outdir, ...more] = process.argv.slice(2);
  if (outdir === undefined) throw new Error('usage: bun packages/catalog/build.ts <folder>');
  await buildPublished(outdir, more);
}
