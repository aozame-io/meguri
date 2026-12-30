/** The files of a catalog that was built into a folder, and how they are made ready for a frame that has no server. */
import { FOLDER } from './copyFrame';

/** By their way from the folder of the catalog: `assets/iframe.js`. */
export type CatalogFiles = ReadonlyMap<string, Blob>;

const TYPES: Readonly<Record<string, string>> = {
  js: 'text/javascript',
  mjs: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  wasm: 'application/wasm',
  json: 'application/json',
};
const endOf = (path: string): string => /\.(?<end>\w+)$/u.exec(path)?.groups?.['end'] ?? '';
/** A browser runs a script only when its type says that it is one. */
const typed = (path: string, file: Blob): Blob => {
  const type = TYPES[endOf(path)] ?? file.type;
  return type === file.type ? file : file.slice(0, file.size, type);
};

const depthOf = (way: string): number => way.replaceAll(/[^/]/gu, '').length;

/**
 * Those of the catalog alone, whichever folder around it was chosen: the one that is nearest to the top. `undefined` when
 * there is none.
 */
export function catalogIn(
  files: CatalogFiles,
): { folder: string; files: CatalogFiles } | undefined {
  const [folder] = [...files.keys()]
    .flatMap((path) => /^(?<folder>(?:.*\/)?)index\.json$/u.exec(path)?.groups?.['folder'] ?? [])
    .filter((way) => files.has(`${way}iframe.html`))
    .toSorted((a, b) => depthOf(a) - depthOf(b));
  if (folder === undefined) return undefined;
  const own = [...files]
    .filter(([path]) => path.startsWith(folder) && !path.endsWith('.map'))
    .map(([path, file]) => [path.slice(folder.length), typed(path, file)] as const);
  return { folder: folder.replace(/\/$/u, ''), files: new Map(own) };
}

/** Which of the files that name is, as the file at `path` says it. */
function fileFor(name: string, path: string, files: CatalogFiles): string | undefined {
  const here = new URL(encodeURI(path), FOLDER);
  if (!URL.canParse(name, here)) return undefined;
  const { href, pathname } = new URL(name, here);
  if (!href.startsWith(FOLDER)) return undefined;
  try {
    const found = decodeURIComponent(pathname.slice(1));
    return files.has(found) ? found : undefined;
  } catch {
    return undefined;
  }
}
const addressOf = (path: string): string => FOLDER + encodeURI(path);

const NAMED =
  /(?<lead>\b(?:from|import)\s*(?:\(\s*(?:\/\*[^*]*\*\/\s*)?)?)(?<quote>["'`])(?<name>\.{0,2}\/[^"'`\n]+)\k<quote>/gu;
const BESIDE =
  /\bnew URL\(\s*(?<name>(?<quote>["'`])[^"'`\n]+\k<quote>)\s*,\s*import\.meta\.url\s*\)/gu;
/** Whatever is called `location`: only while the script runs it is known whether it is that of the page. */
const PLACE =
  /(?<![\w$.])(?<place>(?:[\w$]+\??\.)*location)(?=\??\.(?:search|href|origin|host|hostname|pathname|protocol|toString)\b)/gu;

/**
 * The script with full addresses for the files that it names, and with the address that the frame would have on a server.
 * No script of a frame can change its `location`, so it reads another one.
 */
export function rewritten(text: string, path: string, files: CatalogFiles): string {
  const done = text
    .replaceAll(NAMED, (all, lead: string, quote: string, name: string) => {
      const found = fileFor(name, path, files);
      return found === undefined ? all : `${lead}${quote}${addressOf(found)}${quote}`;
    })
    .replaceAll(BESIDE, 'new URL(__file($<name>,__here))')
    .replaceAll('import.meta.url', '__here')
    .replaceAll(PLACE, '__at($<place>)');
  return done.includes('__here') ? `const __here=${JSON.stringify(addressOf(path))};${done}` : done;
}

const URLS = /url\(\s*(?<quote>["']?)(?<name>[^"')#][^"')]*)\k<quote>\s*\)/gu;
/** The pictures and fonts of a style, written into it: the frame could not find them beside it. */
async function whole(text: string, path: string, files: CatalogFiles): Promise<string> {
  const names = new Set(Array.from(text.matchAll(URLS), ({ groups }) => groups?.['name'] ?? ''));
  const found = await Promise.all(
    [...names].map(async (name) => {
      const file = files.get(fileFor(name, path, files) ?? '');
      return file === undefined ? undefined : ([name, await dataUrl(file)] as const);
    }),
  );
  const known = new Map(found.filter((one) => one !== undefined));
  return text.replaceAll(URLS, (all, _quote: string, name: string) => {
    const url = known.get(name);
    return url === undefined ? all : `url("${url}")`;
  });
}
async function dataUrl(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return `data:${file.type};base64,${bytes.toBase64()}`;
}

/** All of them, as a frame takes them. The older scripts in a page are left as they are but for the address they read. */
export async function readyFiles(
  files: CatalogFiles,
): Promise<{ files: CatalogFiles; html: string }> {
  const ready = await Promise.all(
    [...files].map(async ([path, file]): Promise<readonly [string, Blob]> => {
      const end = endOf(path);
      if (end !== 'js' && end !== 'mjs' && end !== 'css') return [path, file];
      const text = await file.text();
      const made = end === 'css' ? await whole(text, path, files) : rewritten(text, path, files);
      return [path, new Blob([made], { type: file.type })];
    }),
  );
  const page = (await files.get('iframe.html')?.text()) ?? '';
  return { files: new Map(ready), html: rewritten(page, 'iframe.html', files) };
}
