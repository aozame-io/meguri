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
