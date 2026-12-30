/** A catalog that is published on the web. */
import { MOST } from '../outside';
import { CatalogError, catalogFrom, type Catalog } from './source';

/** The folder of the catalog, whichever of its pages was copied; `undefined` when it is no address of a page. */
export function catalogAddress(text: string): string | undefined {
  const typed = text.trim();
  const isLocal = /^(?:localhost|127\.0\.0\.1)(?=[:/]|$)/u.test(typed);
  const full = /^[a-z][a-z\d+.-]*:\/\//iu.test(typed)
    ? typed
    : `${isLocal ? 'http' : 'https'}://${typed}`;
  if (typed === '' || !URL.canParse(full)) return undefined;
  const { protocol, origin, pathname } = new URL(full);
  if (protocol !== 'https:' && protocol !== 'http:') return undefined;
  const folder = pathname.replace(/[^/]*\.html$/u, '');
  return `${origin}${folder.endsWith('/') ? folder : `${folder}/`}`;
}
/** The last folder of the address, or the machine. */
const nameOf = (address: string): string => {
  const { host, pathname } = new URL(address);
  const last = pathname.split('/').findLast((part) => part !== '');
  try {
    return last === undefined ? host : decodeURIComponent(last);
  } catch {
    return host;
  }
};

/** Longer than this nobody waits for an answer, in milliseconds. */
const PATIENCE = 20_000;
/** The file, or `undefined` when there is none. Says nothing about who asks. */
async function fileAt(url: string, address: string): Promise<unknown> {
  let answer: Response;
  try {
    answer = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(PATIENCE),
    });
  } catch {
    throw new CatalogError('unreachable', address);
  }
  if (!answer.ok || Number(answer.headers.get('content-length')) > MOST.file) return undefined;
  try {
    return await answer.json();
  } catch {
    return undefined;
  }
}

/**
 * What the frame may do. One from elsewhere keeps its own storage, which it cannot use to reach this page. One from the
 * same place as this page could reach it, so it gets none.
 */
const rightsFor = (address: string): string =>
  new URL(address).origin === globalThis.location.origin
    ? 'allow-scripts allow-forms'
    : 'allow-scripts allow-forms allow-same-origin';

/** Reads the catalog at that address. Fails with a `CatalogError` that says why, when there is none to read. */
export function openCatalog(place: string, own: { name?: string } = {}): Promise<Catalog> {
  const address = catalogAddress(place);
  if (address === undefined) return Promise.reject(new CatalogError('address', place));
  return catalogFrom({
    address,
    name: own.name ?? nameOf(address),
    origin: new URL(address).origin,
    rights: rightsFor(address),
    read: (path) => fileAt(address + path, address),
    load(frame, page) {
      frame.src = address + page;
    },
  });
}
