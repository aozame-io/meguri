/** Reads a workbook of Excel: a page with a table for each sheet. The file itself is never written. */
import { DiagramError } from '../file/error';
import { elementsOf, type XmlElement } from '../file/xml';
import { newPage, type Diagram, type Page, type Unread } from '../model';
import { MOST } from '../outside';
import { ofType, partsIn } from '../visio/parts';
import { sharedIn } from './scan';
import { sheetIn, type Book } from './sheet';
import { stylesIn } from './styles';

/** Some programs write letters and a colon before every name. */
const named = (element: XmlElement, name: string): XmlElement[] =>
  elementsOf(element).filter((one) => one.name.replace(/^.*:/u, '') === name);

export async function readXlsx(file: Uint8Array<ArrayBuffer>, name: string): Promise<Diagram> {
  try {
    return await read(file, name);
  } catch (error) {
    throw error instanceof DiagramError
      ? error
      : new DiagramError('the workbook is damaged', { cause: error });
  }
}

async function read(file: Uint8Array<ArrayBuffer>, name: string): Promise<Diagram> {
  const parts = partsIn(file);
  const [main = ''] = ofType(await parts.pointers(''), 'officeDocument');
  const [root, pointers] = await Promise.all([parts.xml(main), parts.pointers(main)]);
  if (root === undefined) throw new DiagramError('the workbook is damaged');
  const textOf = async (part: string | undefined): Promise<string> => {
    const bytes = part === undefined ? undefined : await parts.bytes(part);
    return bytes === undefined ? '' : new TextDecoder().decode(bytes);
  };
  const [words, looks, theme] = ['sharedStrings', 'styles', 'theme'].map(
    (type) => ofType(pointers, type)[0],
  );
  const styles = stylesIn(await textOf(looks), await textOf(theme));
  const of1904 = named(root, 'workbookPr')[0]?.attrs['date1904'];
  const book: Book = {
    shared: sharedIn(await textOf(words)),
    styles,
    isFrom1904: of1904 === '1' || of1904 === 'true',
    left: MOST.cells,
    letters: 100_000_000,
    looked: MOST.cells,
  };

  const unread = new Set<Unread>();
  const pages: Page[] = [];
  const sheets = named(root, 'sheets').flatMap((all) => named(all, 'sheet'));
  // oxlint-disable-next-line no-restricted-syntax -- one after the other: together they may have only so many cells
  for (const { attrs } of sheets) {
    const id = Object.entries(attrs).find(([key]) => /(?:^|:)id$/u.test(key))?.[1] ?? '';
    const pointer = pointers.get(id);
    if ((attrs['state'] ?? 'visible') !== 'visible') unread.add('hidden');
    else if (pointer?.type.endsWith('/worksheet') === true) {
      // oxlint-disable-next-line no-await-in-loop -- as above
      const found = sheetIn(await textOf(pointer.to), book);
      found.unread.forEach((one) => {
        unread.add(one);
      });
      pages.push({ ...newPage(attrs['name'] ?? ''), cells: found.cells });
    } else unread.add('pictures');
  }
  if (pages.length === 0)
    pages.push({ ...newPage(name.replace(/\.[a-z]+$/iu, '')), cells: { rows: [] } });
  return { pages, kept: undefined, ...(unread.size === 0 ? {} : { unread }) };
}
