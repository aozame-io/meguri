/** Files of Visio, made here from their parts. */
import { deflateRawSync } from 'node:zlib';

import { readDiagram } from '../src/file/open';
import type { Line, Shape, Thing } from '../src/model';

const encoded = (text: string): Uint8Array => new TextEncoder().encode(text);
/** An archive with the files in it, packed or as they are. The sums that a reader could check are left at 0. */
export function zipOf(
  files: Readonly<Record<string, string | Uint8Array>>,
  isPacked = true,
): Uint8Array<ArrayBuffer> {
  const [locals, entries]: [Uint8Array[], Uint8Array[]] = [[], []];
  let at = 0;
  Object.entries(files).forEach(([name, content]) => {
    const plain = typeof content === 'string' ? encoded(content) : content;
    const data = isPacked ? deflateRawSync(plain) : plain;
    const label = encoded(name);
    const about = (offset: number, head: Uint8Array): Uint8Array => {
      const view = new DataView(head.buffer);
      view.setUint16(offset, isPacked ? 8 : 0, true);
      view.setUint32(offset + 10, data.length, true);
      view.setUint32(offset + 14, plain.length, true);
      view.setUint16(offset + 18, label.length, true);
      return head;
    };
    const local = about(8, new Uint8Array(30));
    new DataView(local.buffer).setUint32(0, 0x04_03_4b_50, true);
    const entry = about(10, new Uint8Array(46));
    new DataView(entry.buffer).setUint32(0, 0x02_01_4b_50, true);
    new DataView(entry.buffer).setUint32(42, at, true);
    locals.push(local, label, data);
    entries.push(entry, label);
    at += local.length + label.length + data.length;
  });
  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  view.setUint32(0, 0x06_05_4b_50, true);
  view.setUint16(10, entries.length / 2, true);
  view.setUint32(16, at, true);
  return new Uint8Array(Buffer.concat([...locals, ...entries, end]));
}

export const cell = (name: string, value: string | number): string =>
  `<Cell N='${name}' V='${String(value)}'/>`;
export const cellsOf = (values: Readonly<Record<string, string | number>>): string =>
  Object.entries(values)
    .map(([name, value]) => cell(name, value))
    .join('');
export type RowOf = readonly [type: string, values: Readonly<Record<string, string | number>>];
export const geometry = (rows: readonly RowOf[], more = ''): string =>
  `<Section N='Geometry' IX='0'>${more}${rows
    .map(([type, values], i) => `<Row T='${type}' IX='${String(i + 1)}'>${cellsOf(values)}</Row>`)
    .join('')}</Section>`;
export const CORNERS: readonly RowOf[] = [
  ['RelMoveTo', { X: 0, Y: 0 }],
  ['RelLineTo', { X: 1, Y: 0 }],
  ['RelLineTo', { X: 1, Y: 1 }],
  ['RelLineTo', { X: 0, Y: 1 }],
  ['RelLineTo', { X: 0, Y: 0 }],
];
/** A shape around a point, in inches from the lower left corner. */
export const shapeAt = (
  id: number,
  [x, y, width, height]: readonly [number, number, number, number],
  inside: string,
  attrs = '',
): string =>
  `<Shape ID='${String(id)}' Type='Shape' ${attrs}>${cellsOf({
    PinX: x,
    PinY: y,
    Width: width,
    Height: height,
    LocPinX: width / 2,
    LocPinY: height / 2,
  })}${inside}</Shape>`;

const pointers = (all: Readonly<Record<string, readonly [type: string, to: string]>>): string =>
  `<Relationships>${Object.entries(all)
    .map(([id, [type, to]]) => `<Relationship Id='${id}' Type='http://x/${type}' Target='${to}'/>`)
    .join('')}</Relationships>`;

type Sample = {
  readonly shapes: string;
  readonly connects?: string;
  readonly masters?: Readonly<Record<string, string>>;
  readonly document?: string;
  readonly theme?: string;
  readonly sheet?: string;
  readonly attrs?: string;
  /** Pages after the first one: what the list says of each, and its shapes. */
  readonly more?: readonly (readonly [entry: string, shapes: string])[];
  readonly files?: Readonly<Record<string, string | Uint8Array>>;
  readonly packed?: boolean;
};
/** A file with a page of 10 by 10 inches. */
export function visioOf(sample: Sample): Blob {
  const masters = Object.entries(sample.masters ?? {});
  const more = sample.more ?? [];
  const size = `${cell('PageWidth', 10)}${cell('PageHeight', 10)}`;
  const pageAs = (shapes: string): string =>
    `<PageContents><Shapes>${shapes}</Shapes></PageContents>`;
  const files: Record<string, string | Uint8Array> = {
    '_rels/.rels': pointers({ r1: ['document', 'visio/document.xml'] }),
    'visio/document.xml': `<?xml version='1.0'?><VisioDocument>${sample.document ?? ''}</VisioDocument>`,
    'visio/_rels/document.xml.rels': pointers({
      r1: ['pages', 'pages/pages.xml'],
      r2: ['masters', 'masters/masters.xml'],
      ...(sample.theme === undefined ? {} : { r3: ['theme', 'theme/theme1.xml'] as const }),
    }),
    'visio/pages/pages.xml': `<Pages><Page ID='0' Name='First' ${sample.attrs ?? ''}><PageSheet>${size}${sample.sheet ?? ''}</PageSheet><Rel r:id='p0'/></Page>${more
      .map(
        ([entry], i) =>
          `<Page ID='${String(i + 1)}' ${entry}><PageSheet>${size}</PageSheet><Rel r:id='p${String(i + 1)}'/></Page>`,
      )
      .join('')}</Pages>`,
    'visio/pages/_rels/pages.xml.rels': pointers(
      Object.fromEntries(
        [0, ...more.keys().map((i) => i + 1)].map((i) => [
          `p${String(i)}`,
          ['page', `page${String(i + 1)}.xml`] as const,
        ]),
      ),
    ),
    'visio/pages/page1.xml': `<PageContents><Shapes>${sample.shapes}</Shapes><Connects>${sample.connects ?? ''}</Connects></PageContents>`,
    'visio/masters/masters.xml': `<Masters>${masters
      .map(([id]) => `<Master ID='${id}'><Rel r:id='m${id}'/></Master>`)
      .join('')}</Masters>`,
    'visio/masters/_rels/masters.xml.rels': pointers(
      Object.fromEntries(masters.map(([id]) => [`m${id}`, ['master', `master${id}.xml`] as const])),
    ),
    ...Object.fromEntries(
      masters.map(([id, shapes]) => [
        `visio/masters/master${id}.xml`,
        `<MasterContents><Shapes>${shapes}</Shapes></MasterContents>`,
      ]),
    ),
    ...Object.fromEntries(
      more.map(([, shapes], i) => [`visio/pages/page${String(i + 2)}.xml`, pageAs(shapes)]),
    ),
    ...(sample.theme === undefined ? {} : { 'visio/theme/theme1.xml': sample.theme }),
    ...sample.files,
  };
  return new Blob([zipOf(files, sample.packed)]);
}

export const thingsIn = async (sample: Sample, page = 0): Promise<readonly Thing[]> => {
  const { pages } = await readDiagram(visioOf(sample));
  return pages[page]?.things ?? [];
};
export const pick = (things: readonly Thing[], id: string): Shape => {
  const found = things.find((thing) => thing.id === id);
  if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
  return found;
};
export const pickLine = (things: readonly Thing[], id: string): Line => {
  const found = things.find((thing) => thing.id === id);
  if (found?.kind !== 'line') throw new Error(`no line ${id}`);
  return found;
};
export const text = (words: string): string => `<Text>${words}\n</Text>`;
export const BOX = geometry(CORNERS);
