/**
 * What the reader had in sight, over the moment in which a newer page takes the place of this one: an artifact of Claude is
 * loaded anew each time that it is published, and so is a file.
 */
import type { Told } from '../fill';

export type Kept = {
  readonly name: string;
  /** The drawing that the reader has seen: what is not the same since is marked. */
  readonly seen: string;
  readonly page: string;
  readonly view: { readonly x: number; readonly y: number; readonly scale: number };
};
/** What the page of an artifact has for this. */
type Hot = {
  readonly data?: unknown;
  readonly ready?: (start: (data: unknown) => void) => void;
  readonly snapshot?: (take: () => unknown) => void;
};
declare global {
  var claude: { readonly hot?: Hot } | undefined;
}

const KEY = 'meguri.page';

const isKept = (value: unknown, name: string): value is Kept =>
  typeof value === 'object' &&
  value !== null &&
  'seen' in value &&
  typeof value.seen === 'string' &&
  'page' in value &&
  'view' in value &&
  'name' in value &&
  value.name === name;

function stored(): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    // The frame that it is in has no storage
    return undefined;
  }
}

/** What was kept of the drawing of this name. */
export async function keptOf({ name }: Told): Promise<Kept | undefined> {
  const hot = globalThis.claude?.hot;
  const handed =
    hot?.ready === undefined
      ? hot?.data
      : await new Promise<unknown>((resolve) => {
          hot.ready?.(resolve);
        });
  return [handed, stored()].find((one): one is Kept => isKept(one, name));
}

export function keepWith(take: () => Kept): void {
  globalThis.claude?.hot?.snapshot?.(take);
  addEventListener('pagehide', () => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(take()));
    } catch {
      // No storage, or no room in it: the page begins anew
    }
  });
}

/** How often a page that this computer serves is asked for again, in milliseconds. */
const EVERY = 2000;
const SERVED = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Loads the page again when there is a newer one. An artifact does that itself. */
export function watchNewer(source: string): void {
  if (location.protocol === 'file:') {
    // A file cannot be asked whether it is newer
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') location.reload();
    });
    return;
  }
  if (!SERVED.has(location.hostname)) return;
  const look = async (): Promise<void> => {
    try {
      const answer = await fetch(location.href, { cache: 'no-store' });
      const page = new DOMParser().parseFromString(await answer.text(), 'text/html');
      const now = page.querySelector('#drawing')?.textContent ?? '';
      if (now !== '' && now !== source) location.reload();
    } catch {
      // It is being written, or the server rests
    }
  };
  setInterval(() => void look(), EVERY);
}
