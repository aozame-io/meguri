/**
 * What `.drawio` has no place for, as JSON in an attribute of the outermost cell of the first page: diagrams.net keeps
 * that, and not what else a file says of itself.
 */
import { DiagramError } from './error';
import type { Read } from './values';
import { onOutermost, type XmlElement } from './xml';

/** What the cell carries under that name. A text that is none of ours is left alone. */
export function extraIn<T>(
  around: XmlElement | undefined,
  name: string,
  read: Read<T>,
): T | undefined {
  const text = around?.attrs[name];
  if (text === undefined) return undefined;
  try {
    return read(JSON.parse(text), name);
  } catch (error) {
    if (error instanceof DiagramError || error instanceof SyntaxError) return undefined;
    throw error;
  }
}
/** The cell with another value there. While it is the same one, the text stays as it is. */
export function withExtraIn(
  element: XmlElement,
  name: string,
  [before, now]: readonly [unknown, unknown],
): XmlElement {
  const [was, is] = [before, now].map((one) =>
    one === undefined ? undefined : JSON.stringify(one),
  );
  return was === is ? element : onOutermost(element, name, is);
}
