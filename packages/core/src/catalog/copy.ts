/** A catalog whose files are on this computer: a folder or an archive that was chosen, instead of an address on the web. */
import { refuseTooLarge, tooLarge } from '../file/error';
import { jsonIn } from '../loose';
import { MOST } from '../outside';
import { readZip } from '../visio/zip';
import { catalogIn, readyFiles, type CatalogFiles } from './copyFiles';
import { BEGINNING, type ForFrame } from './copyFrame';
import { CatalogError, catalogFrom, type Catalog } from './source';

/** A catalog that was built into a folder, as this computer has it. It is shown without a network. */
export type CatalogCopy = {
  /** Stands for it in a drawing: `catalog:` and its name, so that the same catalog fits on another computer. */
  readonly address: string;
  readonly name: string;
  readonly files: CatalogFiles;
};
const COPY = 'catalog:';

/** The name that the catalog gives itself, or else that of its folder. */
async function titleIn(files: CatalogFiles, folder: string): Promise<string> {
  const page = (await files.get('index.html')?.text()) ?? '';
  const title = new DOMParser().parseFromString(page, 'text/html').title.trim();
  const isOwn = title !== '' && !/^soroe$|\bstorybook$/iu.test(title);
  return isOwn ? title : (folder.split('/').findLast((part) => part !== '') ?? 'catalog');
}
/** Finds the catalog among the files of a folder. Throws a `CatalogError` when there is none, and a `DiagramError` when it is too large. */
export async function copyOf(given: CatalogFiles): Promise<CatalogCopy> {
  const found = catalogIn(given);
  if (found === undefined) throw new CatalogError('noCatalog', '');
  const bytes = [...found.files.values()].reduce((sum, { size }) => sum + size, 0);
  if (found.files.size > MOST.files || bytes > MOST.file)
    throw tooLarge('the catalog is too large');
  const name = await titleIn(found.files, found.folder);
  // A file that was chosen can no longer be read when it changes, as it does with every build
  const files = await Promise.all(
    [...found.files].map(
      async ([path, file]) =>
        [path, new Blob([await file.arrayBuffer()], { type: file.type })] as const,
    ),
  );
  const copy = { address: `${COPY}${encodeURIComponent(name)}`, name, files: new Map(files) };
  // Says so now when there are no stories in it
  await openCopy(copy);
  return copy;
}
/** The name of the copy that a drawing asks for; `undefined` for a catalog at an address of the web. */
export function copyName(address: string): string | undefined {
  if (!address.startsWith(COPY)) return undefined;
  try {
    return decodeURIComponent(address.slice(COPY.length));
  } catch {
    return address.slice(COPY.length);
  }
}
export function openCopy({ address, name, files }: CatalogCopy): Promise<Catalog> {
  let ready: ReturnType<typeof readyFiles> | undefined;
  const pages = new WeakMap<HTMLIFrameElement, string>();
  const give = async (frame: HTMLIFrameElement): Promise<void> => {
    ready ??= readyFiles(files);
    const message: ForFrame = { ...(await ready), place: pages.get(frame) ?? '' };
    // It has no origin that could be named. There is nothing in it but the catalog itself
    frame.contentWindow?.postMessage(message, '*');
  };
  return catalogFrom({
    address,
    name,
    // Its frames are from nowhere, and nobody else is
    origin: 'null',
    rights: 'allow-scripts allow-forms',
    async read(path) {
      return jsonIn(await files.get(path)?.text());
    },
    load(frame, place) {
      if (!pages.has(frame)) frame.addEventListener('load', () => void give(frame));
      pages.set(frame, place);
      frame.srcdoc = BEGINNING;
    },
  });
}

/** The files of an archive, as if it had been a folder. */
export async function filesInZip(archive: Blob): Promise<CatalogFiles> {
  refuseTooLarge(archive);
  const { names, read } = readZip(new Uint8Array(await archive.arrayBuffer()));
  const files = await Promise.all(
    names.map(async (name) => {
      const bytes = await read(name);
      return bytes === undefined ? [] : [[name, new Blob([bytes])] as const];
    }),
  );
  return new Map(files.flat());
}
