/** Puts a drawing into the page. The command line tool runs it wherever it is. */
import { createHash } from 'node:crypto';

import type { Diagram } from '@meguri-dev/core';

import { linkTo, LONGEST, PUBLIC } from '../app/src/link';
import { withCellsDrawn } from '../core/src/cells/drawing';
import { drawnPages } from '../core/src/draw/html';
import { cutFonts, writeDiagram } from '../core/src/index';
import { SHEET_STYLE } from '../core/src/viewer/look';

/** What the page is told beside the drawings. */
export type Told = {
  /** The name of the file. */
  readonly name: string;
  readonly facts: string;
  /** The facts as they were before, to mark what is not the same. */
  readonly earlier?: string | undefined;
  /** The address of the list that this page is from. */
  readonly home?: string | undefined;
  /** Opens the drawing in the app. Missing when it is too large for a link. */
  readonly link?: string | undefined;
};
type Given = {
  readonly name: string;
  readonly diagram: Diagram;
  readonly earlier?: Diagram | undefined;
  readonly home?: string | undefined;
};

/** The places in the page that `buildPage` makes. */
const PLACES = {
  told: '<script type="application/json" id="drawing"></script>',
  drawn: '<main></main>',
  title: '<title>meguri</title>',
  style: '</style>',
};

const escaped = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** What is on the pages, to compare and to list. A picture is there already, drawn: only which one it is counts. */
const factsOf = ({ pages }: Pick<Diagram, 'pages'>): string =>
  JSON.stringify({ pages }, (_, value: unknown) =>
    typeof value === 'string' && value.startsWith('data:') && value.length > 200
      ? `data:${createHash('sha256').update(value).digest('hex')}`
      : value,
  );

/** `page` is what `buildPage` gave. */
export async function pageWith(page: string, given: Given): Promise<string> {
  if (!Object.values(PLACES).every((place) => page.includes(place)))
    throw new Error('this page has no place for a drawing');
  const { name, earlier, home } = given;
  const { diagram: whole } = await cutFonts(given.diagram);
  const link = await linkTo(PUBLIC, { text: writeDiagram(whole), name });
  const diagram = withCellsDrawn(whole);
  const told: Told = {
    name,
    facts: factsOf(diagram),
    earlier: earlier && factsOf(withCellsDrawn(earlier)),
    home,
    link: link.length > LONGEST ? undefined : link,
  };
  const { sections, faces } = drawnPages(diagram, { embed: false });
  // No text of the drawing can end the script that it is in
  const inside = JSON.stringify(told).replaceAll('<', String.raw`\u003c`);
  return page
    .replace(PLACES.title, () => `<title>${escaped(name)}</title>`)
    .replace(PLACES.style, () => `${SHEET_STYLE}${faces}</style>`)
    .replace(PLACES.drawn, () => `<main>${sections}</main>`)
    .replace(PLACES.told, () => PLACES.told.replace('></', () => `>${inside}</`));
}
