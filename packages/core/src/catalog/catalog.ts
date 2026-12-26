/**
 * A published catalog of components, such as one made with Soroe: its parts, to be put into a drawing as they really are.
 *
 * A part runs code of the catalog, so it is shown in a frame of its own that cannot reach the page around it.
 */
import { detailsIn, partsIn, refIn, type CatalogPart, type PartDetails } from './read';
import { codeWith } from './snippet';
import { storySize } from './storySize';
import { argsOf, type Props } from './values';

/** `address`: that is none. `unreachable`: nobody answers there, or not to other pages. `noCatalog`: something else is there. */
export type CatalogProblem = 'address' | 'unreachable' | 'noCatalog';
export class CatalogError extends Error {
  override readonly name = 'CatalogError';
  readonly problem: CatalogProblem;
  constructor(problem: CatalogProblem, address: string) {
    super(`${problem}: ${address}`);
    this.problem = problem;
  }
}

export type Catalog = {
  /**
   * Where it is, ending in `/`. A drawing holds this for each part that comes from here. `''` for the catalog that the
   * editor is a page of: its parts are the shapes with a `screen` and no address.
   */
  readonly address: string;
  readonly name: string;
  readonly parts: readonly CatalogPart[];
  /** The props and the code of a part, loaded when they are first asked for. */
  readonly details: (part: string) => Promise<PartDetails>;
  /** A frame with the story, and with these props in place of its own. `undefined` when the catalog has no such story. */
  readonly show: (story: string, props: Props) => CatalogFrame | undefined;
  /** Whether every text reaches a part. One from another place only takes what fits into an address. */
  readonly takesAll?: boolean;
  /** Whether its stories have been shown and did not say how large they are. Such an older catalog takes only Latin letters. */
  readonly isOlder?: () => boolean;
};
export type CatalogFrame = {
  readonly element: HTMLElement;
  /** Shows the story with other props. */
  readonly set: (props: Props) => void;
};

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
  if (!answer.ok) return undefined;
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

function frameOf(address: string, story: string, title: string, props: Props): CatalogFrame {
  const element = document.createElement('iframe');
  element.setAttribute('sandbox', rightsFor(address));
  element.referrerPolicy = 'no-referrer';
  element.title = title;
  // What the drawing has under it would show through
  element.style.background = '#fff';
  const set = (now: Props): void => {
    const args = argsOf(now);
    // `embed`: a story that plays by itself does not begin
    const src = `${address}iframe.html?viewMode=story&id=${encodeURIComponent(story)}&embed=true${args === '' ? '' : `&args=${args}`}`;
    if (element.src !== src) element.src = src;
  };
  set(props);
  return { element, set };
}

/** After this time, in milliseconds, a story that is there has said how large it is. */
const SOON = 3000;
function listenTo(address: string) {
  const { origin } = new URL(address);
  let [hasSpoken, isOlder] = [false, false];
  const hear = ({ origin: from, data }: MessageEvent<unknown>): void => {
    // A frame without rights is from nowhere
    if ((from !== origin && from !== 'null') || storySize(data) === undefined) return;
    hasSpoken = true;
    removeEventListener('message', hear);
  };
  addEventListener('message', hear);
  return {
    isOlder: () => isOlder && !hasSpoken,
    watch(frame: HTMLElement): void {
      frame.addEventListener('load', () => {
        setTimeout(() => {
          isOlder = true;
        }, SOON);
      });
    },
  };
}

/** Reads the catalog at that address. Throws a `CatalogError` that says why, when there is none to read. */
export async function openCatalog(place: string, own: { name?: string } = {}): Promise<Catalog> {
  const address = catalogAddress(place);
  if (address === undefined) throw new CatalogError('address', place);
  const [index, manifest] = await Promise.all([
    fileAt(`${address}index.json`, address),
    // An older catalog has none: its parts are shown, without their props
    fileAt(`${address}manifests/components.json`, address).catch(() => undefined),
  ]);
  const parts = partsIn(index, manifest);
  if (parts === undefined) throw new CatalogError('noCatalog', address);
  const titles = new Map(
    parts.flatMap(({ name, stories }) =>
      stories.map((story) => [story.id, `${name}: ${story.name}`] as const),
    ),
  );
  const load = (part: string, name: string): Promise<unknown> => {
    const ref = refIn(manifest, part, name);
    const url = ref === undefined ? undefined : new URL(ref, `${address}manifests/`).href;
    return url?.startsWith(address) === true ? fileAt(url, address) : Promise.resolve();
  };
  const known = new Map<string, Promise<PartDetails>>();
  const heard = listenTo(address);
  return {
    address,
    name: own.name ?? nameOf(address),
    parts,
    details(part) {
      const before = known.get(part);
      if (before !== undefined) return before;
      const read = async (): Promise<PartDetails> => {
        try {
          const files = await Promise.all([load(part, 'docgen'), load(part, 'stories')]);
          return detailsIn(part, ...files);
        } catch (error) {
          // Asked for again the next time
          known.delete(part);
          throw error;
        }
      };
      const now = read();
      known.set(part, now);
      return now;
    },
    show(story, props) {
      const title = titles.get(story);
      if (title === undefined) return undefined;
      const frame = frameOf(address, story, title, props);
      heard.watch(frame.element);
      return frame;
    },
    isOlder: heard.isOlder,
  };
}

/** The part that a story belongs to. */
export const partWith = ({ parts }: Catalog, story: string): CatalogPart | undefined =>
  parts.find(({ stories }) => stories.some(({ id }) => id === story));

/** The code of a part with these props, to be put into an app; `undefined` when the catalog does not give it. */
export function codeOf(
  { name, imports, stories }: PartDetails,
  story: string,
  props: Props,
): string | undefined {
  const snippet = stories.get(story)?.snippet;
  const code = snippet === undefined ? undefined : codeWith(snippet, name, props);
  return code === undefined
    ? undefined
    : [...imports, ...(imports.length === 0 ? [] : ['']), code].join('\n');
}
