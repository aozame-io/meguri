/** Draws a page of a file as a picture. */
import { drawPng, drawSvg, sure, ThingId, type Diagram } from '@meguri-dev/core';

import { checked, put, ToldError } from './files';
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

type DrawOptions = {
  readonly out?: string | undefined;
  readonly page?: string | undefined;
  readonly only?: string | undefined;
  readonly dark?: boolean | undefined;
};
/** Writes the picture, and says which one it is. */
export async function draw(name: string, { out, page, only, dark }: DrawOptions): Promise<string> {
  const found = await checked(name);
  const { diagram } = found;
  if (diagram === undefined) throw new ToldError(tellFindings(name, found));
  const file = out ?? `${name.replace(/(?:\.flow)?\.[a-z]+$/iu, '')}.png`;
  const options = {
    page: pageIn(diagram, page),
    ...(only === undefined ? {} : { only: only.split(',').map((id) => sure(ThingId, id)) }),
    theme: dark === true ? ('dark' as const) : ('light' as const),
  };
  const said: string[] = [];
  if (file.toLowerCase().endsWith('.svg')) await put(file, drawSvg(diagram, options));
  else {
    const painter = painterWith((letters) => {
      said.push(
        `This computer has no font for ${letters.slice(0, 10).join(' ')}: the picture shows boxes for them, and the drawing itself is fine. To see them, install a font such as fonts-noto-cjk`,
      );
    });
    const picture = await drawPng(diagram, { ...options, painter });
    await put(file, new Uint8Array(await picture.arrayBuffer()));
  }
  if (found.findings.length > 0) said.push(tellFindings(name, found));
  said.push(`${file} (page ${String(options.page + 1)} of ${String(diagram.pages.length)})`);
  return said.join('\n');
}
