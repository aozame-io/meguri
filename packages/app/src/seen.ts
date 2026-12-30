/** What a file is shown as, with what was read for it. */
import { readDiagram, type Diagram } from 'meguri/preact';

import { isPdf, mayBeDrawing, pictureType } from './fileKind';
import { textIn, type Told } from './fileText';
import { signOf } from './folder';

/** What there is to see of a file. */
export type Seen =
  | { readonly kind: 'pdf'; readonly file: File }
  | { readonly kind: 'none'; readonly file: File }
  | { readonly kind: 'picture'; readonly file: File; readonly type: string }
  | { readonly kind: 'drawing'; readonly file: File; readonly diagram: Diagram }
  | ({ readonly kind: 'text'; readonly file: File } & Told);

async function drawingIn(file: File): Promise<Diagram | undefined> {
  if (!mayBeDrawing(file.name)) return undefined;
  try {
    // Most files of SQL have no table, and are read as a text
    if (signOf(file.name)?.test(await file.text()) === false) return undefined;
    return await readDiagram(file, { name: file.name });
  } catch {
    return undefined;
  }
}
export async function seenIn(file: File): Promise<Seen> {
  if (isPdf(file.name)) return { kind: 'pdf', file };
  const type = pictureType(file.name);
  if (type !== undefined) return { kind: 'picture', file, type };
  const diagram = await drawingIn(file);
  if (diagram !== undefined) return { kind: 'drawing', file, diagram };
  const told = await textIn(file);
  return told === undefined ? { kind: 'none', file } : { kind: 'text', file, ...told };
}
