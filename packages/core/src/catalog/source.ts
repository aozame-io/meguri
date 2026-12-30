/**
 * A catalog of components, such as one made with Soroe or Storybook: its parts, to be put into a drawing as they really are.
 *
 * A part runs code of the catalog, so it is shown in a frame of its own that cannot reach the page around it.
 */
import { FOLDER } from './copyFrame';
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

/** Where the files of a catalog come from. */
export type Source = {
  readonly address: string;
  readonly name: string;
  /** Who a message of one of its frames is from. */
  readonly origin: string;
  /** What a frame of it may do. */
  readonly rights: string;
  /** The content of a file by its way from the folder; `undefined` when there is none. */
  readonly read: (path: string) => Promise<unknown>;
  readonly load: (frame: HTMLIFrameElement, page: string) => void;
};

/** `load` puts a page of the catalog into the frame, by its address from the folder of the catalog. */
function frameOf(
  { rights, load }: Pick<Source, 'rights' | 'load'>,
  story: string,
  title: string,
  props: Props,
): CatalogFrame {
  const element = document.createElement('iframe');
  element.setAttribute('sandbox', rights);
  element.referrerPolicy = 'no-referrer';
  element.title = title;
  // What the drawing has under it would show through
  element.style.background = '#fff';
  let shown = '';
  const set = (now: Props): void => {
    const args = argsOf(now);
    // `embed`: a story that plays by itself does not begin
    const page = `iframe.html?viewMode=story&id=${encodeURIComponent(story)}&embed=true${args === '' ? '' : `&args=${args}`}`;
    if (shown === page) return;
    shown = page;
    load(element, page);
  };
  set(props);
  return { element, set };
}

/** After this time, in milliseconds, a story that is there has said how large it is. */
const SOON = 3000;
function listenTo(origin: string) {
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

/** Reads what the catalog says about itself. Throws a `CatalogError` when it is none. */
export async function catalogFrom(source: Source): Promise<Catalog> {
  const { address, name, read } = source;
  const [index, manifest] = await Promise.all([
    read('index.json'),
    // An older catalog has none: its parts are shown, without their props
    read('manifests/components.json').catch(() => undefined),
  ]);
  const parts = partsIn(index, manifest);
  if (parts === undefined) throw new CatalogError('noCatalog', address);
  const titles = new Map(
    parts.flatMap(({ name: part, stories }) =>
      stories.map((story) => [story.id, `${part}: ${story.name}`] as const),
    ),
  );
  const load = (part: string, kind: string): Promise<unknown> => {
    const ref = refIn(manifest, part, kind);
    const url = ref === undefined ? undefined : new URL(ref, `${FOLDER}manifests/`).href;
    return url?.startsWith(FOLDER) === true
      ? read(decodeURI(url.slice(FOLDER.length)))
      : Promise.resolve();
  };
  const known = new Map<string, Promise<PartDetails>>();
  const heard = listenTo(source.origin);
  return {
    address,
    name,
    parts,
    details(part) {
      const before = known.get(part);
      if (before !== undefined) return before;
      const ask = async (): Promise<PartDetails> => {
        try {
          const files = await Promise.all([load(part, 'docgen'), load(part, 'stories')]);
          return detailsIn(part, ...files);
        } catch (error) {
          // Asked for again the next time
          known.delete(part);
          throw error;
        }
      };
      const now = ask();
      known.set(part, now);
      return now;
    },
    show(story, props) {
      const title = titles.get(story);
      if (title === undefined) return undefined;
      const frame = frameOf(source, story, title, props);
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
