/** Tells the files of Visio and PowerPoint apart: both are archives that say what is the main thing in them. */
import { DiagramError } from '../file/error';
import type { Diagram } from '../model';
import { partsIn } from './parts';

const isDeck = async (file: Uint8Array<ArrayBuffer>): Promise<boolean> => {
  try {
    const pointers = await partsIn(file).pointers('');
    const named = [...pointers.values()].find(({ type }) => type.endsWith('/officeDocument'));
    const main = named === undefined ? undefined : await partsIn(file).xml(named.to);
    return main !== undefined && /(?:^|:)presentation$/u.test(main.name);
  } catch (error) {
    throw error instanceof DiagramError
      ? error
      : new DiagramError('the archive is damaged', { cause: error });
  }
};
export async function readOffice(file: Uint8Array<ArrayBuffer>): Promise<Diagram> {
  if (await isDeck(file)) {
    const { readPptx } = await import('../pptx/readPptx');
    return readPptx(file);
  }
  const { readVisio } = await import('./read');
  return readVisio(file);
}
