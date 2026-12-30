/** What a file of our own form holds of a `.drawio` file, for the way back there. */
import type { Kept, Page } from '../model';
import { DiagramError } from './error';
import { keptOf } from './kept';
import { longString, wrong, type Read } from './values';
import { elementsOf, parseXml, type XmlElement } from './xml';

export const xml: Read<XmlElement> = (value, at) => {
  try {
    return parseXml(longString(value, at));
  } catch (error) {
    throw error instanceof DiagramError ? error : wrong(at, 'XML');
  }
};
/** The cell of a thing that came from a `.drawio` file, for the way back there. */
export const kept: Read<Kept | undefined> = (value, at) => {
  const found = keptOf(xml(value, at));
  if (found === undefined) throw wrong(at, 'a cell');
  return found;
};

/** The page of a `.drawio` file without its things. */
export const keptPage: Read<Page['kept']> = (value, at) => {
  const page = xml(value, at);
  const [model] = elementsOf(page, 'mxGraphModel');
  if (page.name !== 'diagram' || model === undefined) throw wrong(at, 'a page');
  return { page, model, root: undefined };
};
