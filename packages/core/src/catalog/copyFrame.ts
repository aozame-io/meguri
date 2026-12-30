/**
 * The page of a catalog that is a copy on this computer. No server gives its files, and a service worker does not answer
 * a frame without rights. So the frame gets all of them from the page around it, and makes addresses for them itself.
 */

/** Stands for the folder of the copy where its files name each other. No machine can ever have this name. */
export const FOLDER = 'https://catalog.invalid/';

export type ForFrame = {
  readonly files: ReadonlyMap<string, Blob>;
  /** `iframe.html`, as the catalog has it. */
  readonly html: string;
  /** The address with the story and its props. A frame without a server has none that the catalog could read. */
  readonly place: string;
};

/**
 * Runs in the frame, from its text: it must not use anything from outside. The names with `__` are what `rewritten` in
 * `copyFiles.ts` puts into the scripts.
 */
function begin(folder: string): void {
  const page = globalThis.document;
  const start = ({ files, html, place }: ForFrame): void => {
    // This also ends the listeners, so the page is only made once
    page.open();
    const urls = new Map<string, string>();
    const keyOf = (address: string): string | undefined => {
      if (!URL.canParse(address, folder)) return undefined;
      const { origin, pathname } = new URL(address, folder);
      try {
        return `${origin}/` === folder ? decodeURIComponent(pathname.slice(1)) : undefined;
      } catch {
        return undefined;
      }
    };
    const urlOf = (address: string): string | undefined => urls.get(keyOf(address) ?? '');
    files.forEach((file, path) => {
      urls.set(path, URL.createObjectURL(file));
    });
    const seen = new URL(place, folder);
    const network = globalThis.fetch;
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- the frame gets the text of this function alone
    const storage = (): object => {
      const kept = new Map<string, string>();
      return {
        get length() {
          return kept.size;
        },
        key: (at: number) => [...kept.keys()][at] ?? null,
        getItem: (name: string) => kept.get(name) ?? null,
        setItem: (name: string, value: unknown) => void kept.set(name, String(value)),
        removeItem: (name: string) => void kept.delete(name),
        clear: () => {
          kept.clear();
        },
      };
    };
    const own = {
      __at: (asked: unknown) => (asked === globalThis.location ? seen : asked),
      __file: (address: string, from: string) => {
        const full = new URL(address, from).href;
        return urlOf(full) ?? full;
      },
      fetch(input: string | URL | Request, ...rest: [RequestInit?]) {
        const address = input instanceof Request ? input.url : String(input);
        const url = urlOf(address);
        if (url !== undefined) return network(url);
        const isGone = keyOf(address) !== undefined;
        return isGone
          ? Promise.resolve(new Response('', { status: 404 }))
          : network(input, ...rest);
      },
      // A frame without rights has no storage, and asking for it is an error
      localStorage: storage(),
      sessionStorage: storage(),
    };
    Object.entries(own).forEach(([name, value]) => {
      Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    });
    // The page has no address that could change
    const go = (_state: unknown, _title: string, to?: string | URL | null): void => {
      if (to !== undefined && to !== null) seen.href = new URL(to, seen).href;
    };
    Object.assign(history, { pushState: go, replaceState: go });
    // What is loaded later: by its property here, and a picture that is in a text below
    const watched: readonly (readonly [object, string])[] = [
      [HTMLScriptElement.prototype, 'src'],
      [HTMLLinkElement.prototype, 'href'],
      [HTMLImageElement.prototype, 'src'],
    ];
    watched.forEach(([kind, name]) => {
      const usual = Object.getOwnPropertyDescriptor(kind, name);
      if (usual === undefined) return;
      Object.defineProperty(kind, name, {
        ...usual,
        set(value: unknown) {
          usual.set?.call(this, urlOf(String(value)) ?? value);
        },
      });
    });
    addEventListener(
      'error',
      ({ target }) => {
        if (!(target instanceof HTMLElement) || target instanceof HTMLScriptElement) return;
        const url = urlOf(target.getAttribute('src') ?? '');
        if (url !== undefined) target.setAttribute('src', url);
      },
      true,
    );
    const made = new DOMParser().parseFromString(html, 'text/html');
    made.querySelectorAll('link[rel~="modulepreload"],link[rel~="preload"],base').forEach((one) => {
      one.remove();
    });
    made
      .querySelectorAll('script[src],link[href],img[src],source[src],video[src]')
      .forEach((one) => {
        const name = one.localName === 'link' ? 'href' : 'src';
        const address = one.getAttribute(name) ?? '';
        const url = urlOf(address);
        if (url === undefined) return;
        one.removeAttribute('crossorigin');
        if (one.getAttribute('type') === 'module') {
          one.removeAttribute(name);
          one.textContent = `import ${JSON.stringify(new URL(address, folder).href)};`;
        } else one.setAttribute(name, url);
      });
    const base = made.createElement('base');
    base.href = folder;
    const map = made.createElement('script');
    map.type = 'importmap';
    const scripts = [...urls].filter(([path]) => /\.m?js$/u.test(path));
    map.textContent = JSON.stringify({
      imports: Object.fromEntries(
        scripts.map(([path, url]) => [folder + encodeURI(path), url] as const),
      ),
    });
    made.head.prepend(base, map);
    // oxlint-disable-next-line typescript/no-deprecated -- only this way the scripts of a page run in their order
    page.write(`<!doctype html>${made.documentElement.outerHTML}`);
    page.close();
  };
  addEventListener('message', ({ source, data }: MessageEvent<ForFrame>) => {
    if (source === parent) start(data);
  });
}

/** What the frame has until it gets the files. */
export const BEGINNING = `<!doctype html><meta charset="utf-8"><script>(${begin.toString()})(${JSON.stringify(FOLDER)})</script>`;
