/** Tells the files of Visio, PowerPoint and Excel apart: all are archives that say what is the main thing in them. */
import { DiagramError } from '../file/error';
import type { Diagram } from '../model';
import { partsIn } from './parts';

/** The name of the outermost element of the main part. */
const mainOf = async (file: Uint8Array<ArrayBuffer>): Promise<string | undefined> => {
  try {
    const pointers = await partsIn(file).pointers('');
    const named = [...pointers.values()].find(({ type }) => type.endsWith('/officeDocument'));
    const main = named === undefined ? undefined : await partsIn(file).xml(named.to);
    return main?.name.replace(/^.*:/u, '');
  } catch (error) {
    throw error instanceof DiagramError
      ? error
      : new DiagramError('the archive is damaged', { cause: error });
  }
};
export async function readOffice(file: Uint8Array<ArrayBuffer>, name: string): Promise<Diagram> {
  const main = await mainOf(file);
  if (main === 'presentation') {
    const { readPptx } = await import('../pptx/readPptx');
    return readPptx(file);
  }
  if (main === 'workbook') {
    const { readXlsx } = await import('../xlsx/readXlsx');
    return readXlsx(file, name);
  }
  const { readVisio } = await import('./read');
  return readVisio(file);
}
