/** Draws a page of a file as a picture. */
import { drawPng, drawSvg, sure, ThingId, type Diagram } from '@meguri-dev/core';
import { withCellsDrawn } from '@meguri-dev/core/later';

import { checked, inTurn, put, ToldError } from './files';
import { painterWith } from './painter';
import { tellFindings } from './telling';

/** By its number from 1, its name or its id. */
export function pageIn({ pages }: Diagram, wanted: string | undefined): number {
  if (wanted === undefined) return 0;
  const named = pages.findIndex(({ id, name }) => id === wanted || name === wanted);
  const at = named === -1 ? Number(wanted) - 1 : named;
  if (pages[at] === undefined)
    throw new ToldError(
      `no page “${wanted}”. There are ${pages.map(({ name }) => name).join(', ')}`,
    );
  return at;
}

/** The ids of `--only`, which are all on the page: else the picture would be empty, and look like a drawing without them. */
function idsIn({ pages }: Diagram, page: number, only: string): ThingId[] {
  const ids = only.split(',').map((id) => sure(ThingId, id.trim()));
  const there = new Set(pages[page]?.things.map(({ id }) => id));
  const missing = ids.filter((id) => !there.has(id));
  if (missing.length > 0) throw new ToldError(`there is no ${missing.join(', ')} on this page`);
  return ids;
}

type DrawOptions = {
  readonly out?: string | undefined;
  readonly page?: string | undefined;
  readonly only?: string | undefined;
  readonly dark?: boolean | undefined;
};
/** Writes the picture, and says which one it is. */
export async function draw(name: string, options: DrawOptions): Promise<string> {
  const { out, page, only, dark } = options;
  const found = await checked(name);
  if (found.diagram === undefined) throw new ToldError(tellFindings(name, found));
  const diagram = withCellsDrawn(found.diagram);
  const file = out ?? `${name.replace(/(?:\.flow)?\.[a-z]+$/iu, '')}.png`;
  if (page === 'all') {
    const [, start = file, end = ''] = /^(?<start>.*)(?<end>\.\w+)$/u.exec(file) ?? [];
    const all: string[] = [];
    await inTurn(
      diagram.pages.map((_, i) => String(i + 1)),
      async (one) =>
        all.push(await draw(name, { ...options, page: one, out: `${start}-${one}${end}` })),
    );
    return all.join('\n');
  }
  const at = pageIn(diagram, page);
  const shown = {
    page: at,
    ...(only === undefined ? {} : { only: idsIn(diagram, at, only) }),
    theme: dark === true ? ('dark' as const) : ('light' as const),
  };
  const said: string[] = [];
  if (file.toLowerCase().endsWith('.svg')) await put(file, drawSvg(diagram, shown));
  else {
    const painter = painterWith((letters) => {
      said.push(
        `This computer has no font for ${letters.slice(0, 10).join(' ')}: the picture shows boxes for them, and the drawing itself is fine. To see them, install a font such as fonts-noto-cjk`,
      );
    });
    const picture = await drawPng(diagram, { ...shown, painter });
    await put(file, new Uint8Array(await picture.arrayBuffer()));
  }
  if (found.findings.length > 0) said.push(tellFindings(name, found));
  said.push(`${file} (page ${String(at + 1)} of ${String(diagram.pages.length)})`);
  return said.join('\n');
}
