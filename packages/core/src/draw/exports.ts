/** The pictures that the shapes of a drawing are exported as, each with a name for its file. */
import type { ThingId } from '../brands';
import type { Exported } from '../exported';
import { zipOf } from '../file/zip';
import { plain, type Diagram, type Shape } from '../model';
import { around, familyOf } from '../shapes/place';
import type { Formulas } from './formulas';
import { drawPng, type Painter } from './png';
import type { ScreenPictures } from './standIns';
import { drawSvg } from './svg';

export type ExportOptions = {
  /** The ids of the shapes whose exports are drawn. Left out, those of all shapes on all pages. */
  readonly only?: readonly string[] | undefined;
  /** What draws the formulas in the texts: `await mathjax()` from `meguri/math`. Left out, they stay as they are written. */
  readonly formulas?: Formulas | undefined;
  /** What draws the PNG files where there is no browser: `await resvg()` from `meguri/resvg`. */
  readonly painter?: Painter | undefined;
  /** Pictures of the real screens, as with `drawSvg`. */
  readonly screens?: ScreenPictures | undefined;
};
export type ExportedFile = { readonly name: string; readonly file: Blob };

type Job = Exported & { readonly page: number; readonly id: ThingId; readonly name: string };

/** A name that every system takes for a file. */
const fileName = (name: string): string =>
  name
    // oxlint-disable-next-line no-control-regex -- they are what is taken out
    .replaceAll(/[\u0000-\u001F"*/:<>?\\|]+/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .replaceAll(/^[ .]+|[ .]+$/gu, '')
    .slice(0, 80)
    .trim();

/** The name of a component, and which of its variants it is. */
const componentName = ({ component }: Shape): string =>
  component === undefined || component.name === ''
    ? ''
    : [component.name, component.kind ?? '', ...(component.also ?? []).map(({ value }) => value)]
        .filter((part) => part !== '')
        .join(' ');

function jobsOf({ pages }: Diagram, only: readonly string[] | undefined): Job[] {
  const taken = new Set<string>();
  /** Two shapes with one name get two files. */
  const nameFor = (shape: Shape, page: string): string => {
    const names = [componentName(shape), shape.name ?? '', plain(shape.text), page];
    const base = names.map(fileName).find((one) => one !== '') ?? 'shape';
    let [found, count] = [base, 1];
    // oxlint-disable-next-line no-restricted-syntax -- counts up to the first free name
    while (taken.has(found.toLowerCase())) {
      count += 1;
      found = `${base} ${String(count)}`;
    }
    taken.add(found.toLowerCase());
    return found;
  };
  return pages.flatMap(({ things, name: page }, at) => {
    const family = familyOf(things);
    return things.flatMap((thing) => {
      if (thing.kind !== 'shape' || thing.exports === undefined) return [];
      if (only !== undefined && !only.includes(thing.id)) return [];
      if ([thing, ...around(family, thing)].some(({ hidden }) => hidden)) return [];
      const name = nameFor(thing, page);
      return thing.exports.map((one) => ({ ...one, page: at, id: thing.id, name }));
    });
  });
}
export const hasExports = ({ pages }: Diagram): boolean =>
  pages.some(({ things }) =>
    things.some((thing) => thing.kind === 'shape' && thing.exports !== undefined),
  );

/** The files for the exports of the shapes: nothing behind a shape is on its picture, and nothing around it. PNG files need a browser or a `painter`. */
export async function drawExports(
  diagram: Diagram,
  { only, formulas, painter, screens }: ExportOptions = {},
): Promise<ExportedFile[]> {
  const files: ExportedFile[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- one after the other: a browser has room for few large canvases at once
  for (const { kind, scale, page, id, name } of jobsOf(diagram, only)) {
    const look = { page, only: [id], margin: 0, background: 'none', formulas, screens };
    const file =
      kind === 'svg'
        ? new Blob([drawSvg(diagram, look)], { type: 'image/svg+xml' })
        : // One after the other: a browser has room for few large canvases at once
          // oxlint-disable-next-line no-await-in-loop
          await drawPng(diagram, { ...look, scale, painter });
    const size = kind === 'svg' || scale === 1 ? '' : `@${String(scale)}x`;
    files.push({ name: `${name}${size}.${kind}`, file });
  }
  return files;
}

/** Files as one archive. */
export async function archiveOf(files: readonly ExportedFile[]): Promise<Blob> {
  const packed = await Promise.all(
    files.map(async ({ name, file }) => ({
      name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    })),
  );
  return new Blob([zipOf(packed)], { type: 'application/zip' });
}
