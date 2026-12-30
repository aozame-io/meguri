/** The folder of a page in a file. `.drawio` has none for its pages that is written down, so it is a word of our own. */
import { extraIn, withExtraIn } from './extras';
import { string, type Read } from './values';
import type { XmlElement } from './xml';

const FOLDER = 'meguriFolder';

/** Nothing where nothing is written. */
export const readFolder: Read<string | undefined> = (value, at) => {
  const name = string(value, at).trim();
  return name === '' ? undefined : name;
};
export const folderIn = (around: XmlElement | undefined): string | undefined =>
  extraIn(around, FOLDER, readFolder);
export const withFolderIn = (element: XmlElement, folder: string | undefined): XmlElement =>
  withExtraIn(element, FOLDER, [element.name === 'mxCell' ? undefined : folderIn(element), folder]);
