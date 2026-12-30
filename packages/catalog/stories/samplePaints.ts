/** Shapes with gradients and patterns over their fills. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [id: string, style: string, fill: string, paints: string];
const ROUND = 'rounded=1;absoluteArcSize=1;arcSize=24;';
const CELLS: readonly Cell[] = [
  ['dawn', ROUND, '#ffd166', 'linear a135 0:#ff5f6d 0.5:#ffc371 1:#7b61ff'],
  ['sun', 'ellipse;', '#ffffff', 'radial 0:#fff3b0 0.6:#ff9f1c 1:#e71d36'],
  ['wheel', 'ellipse;', '#ffffff', 'conic 0:#ff5f6d 0.33:#ffd166 0.66:#2ec4b6 1:#ff5f6d'],
  ['gem', 'rhombus;', '#ffffff', 'diamond 0:#ffffff 1:#3a86ff'],
  ['dots', ROUND, '#d8f3dc', 'dots a45 g12 s4 0:#40916c'],
  ['tile', ROUND, '#e0e7ff', 'checks g14 o0.35 0:#4361ee|linear a180 0:#ffffff:0 1:#4361ee'],
  ['paper', ROUND, '#fff1e6', 'grid g16 s1 0:#e07a5f'],
  ['last', 'shape=hexagon;', '#90e0ef', ''],
];
const cell = ([id, style, fill, paints]: Cell, i: number): string =>
  `<mxCell id="${id}" value="" style="${style}html=1;strokeColor=#33415c;fillColor=${fill};${paints === '' ? '' : `meguriPaints=${paints};`}" vertex="1" parent="1"><mxGeometry x="${String(40 + (i % 4) * 130)}" y="${String(40 + Math.floor(i / 4) * 130)}" width="110" height="110" as="geometry"/></mxCell>`;

const drawing = (cells: readonly Cell[]): Promise<Diagram> =>
  readDrawio(
    `<mxfile><diagram id="p" name="Paints"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.map(cell).join('')}</root></mxGraphModel></diagram></mxfile>`,
  );
export const paints: Diagram = await drawing(CELLS);

/** Two hills under the sun. */
const VIEW = `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40" viewBox="0 0 60 40"><path d="M0 0H60V40H0Z" fill="#bde0fe"/><circle cx="44" cy="11" r="6" fill="#ffb703"/><path d="M0 40L18 16L34 40Z" fill="#40916c"/><path d="M22 40L42 22L60 38V40Z" fill="#2d6a4f"/></svg>`;
const SEEN = `w60 h40 i${encodeURIComponent(`data:image/svg+xml,${encodeURIComponent(VIEW)}`)} 0:#7b61ff`;
export const picturePaints: Diagram = await drawing([
  ['cover', 'ellipse;', '#ffffff', `picture ${SEEN}`],
  ['whole', ROUND, '#fff1e6', `picture fwhole ${SEEN}`],
  ['stretch', 'rhombus;', '#ffffff', `picture fstretch ${SEEN}`],
  ['turned', ROUND, '#ffffff', `picture a90 ${SEEN}`],
  ['tile', ROUND, '#ffffff', `picture ftile z0.5 ${SEEN}`],
  ['askew', 'shape=hexagon;', '#ffffff', `picture ftile a30 z0.7 ${SEEN}`],
  ['under', ROUND, '#ffffff', `picture ${SEEN}|linear a180 0:#ffffff:0 1:#1d3557`],
  ['faint', ROUND, '#ffffff', `picture ftile o0.35 z0.35 ${SEEN}`],
]);
