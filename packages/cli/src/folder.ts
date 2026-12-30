/** Drawings as a folder of pages for those who only look: any server of files can have it, and a phone can install it. */
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, posix, relative, resolve, sep } from 'node:path';

import { type Change, cutFonts, DiagramError, drawHtml, type Diagram } from '@meguri-dev/core';
import { finish } from '@okeru/pwa/finish';

import { svgText } from '../../core/src/canvas/marks';
import { pageWith } from '../../page/fill';
import { changesSince, earlier, opened, put, ToldError } from './files';
import { appIcon, emptyPage } from './packed';

export type FolderOptions = {
  readonly out: string;
  /** Marks what is not as it was at this commit. */
  readonly since?: string | undefined;
  /** The name under which it can be installed as an app. Left out, it is only pages. */
  readonly app?: string | undefined;
  /** A square PNG for that app. */
  readonly icon?: string | undefined;
};

/** What is taken out of a folder. A file with another ending is taken when it is named. */
const DRAWINGS = /\.(?:megu|drawio|mmd|mermaid)$/iu;
/** By this the tool knows a folder that it made itself. */
const MADE = '<meta name="generator" content="meguri folder">';

async function drawingsIn(name: string): Promise<string[]> {
  const found = await stat(name).catch(() => undefined);
  if (found?.isDirectory() !== true) return [name];
  const entries = await readdir(name, { withFileTypes: true });
  const all = entries
    .filter((one) => !one.name.startsWith('.') && one.name !== 'node_modules')
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .map((one): Promise<string[]> => {
      const path = join(name, one.name);
      if (one.isDirectory()) return drawingsIn(path);
      return Promise.resolve(one.isFile() && DRAWINGS.test(one.name) ? [path] : []);
    });
  const lists = await Promise.all(all);
  return lists.flat();
}

/** Nothing that somebody else put there is written over. The pages of the last time go: a drawing may have gone too. */
async function clear(out: string): Promise<void> {
  const there = await readdir(out, { recursive: true }).catch(() => []);
  if (there.length === 0) return;
  const pages = there.filter((file) => file.endsWith('.html')).map((file) => join(out, file));
  const texts = await Promise.all(pages.map((file) => readFile(file, 'utf8')));
  const made = pages.filter((_, i) => texts[i]?.includes(MADE) === true);
  if (!made.includes(join(out, 'index.html')))
    throw new ToldError(`${out} has other files in it. Name a new folder with -o`);
  await Promise.all(made.map((file) => rm(file)));
}

/** The parts of the way to a file that all have: the folder of a single one. */
function commonOf(files: readonly string[]): string {
  const ways = files.map((file) => dirname(file).split(sep));
  const [first = []] = ways;
  const apart = first.findIndex((part, i) => ways.some((way) => way[i] !== part));
  return (apart === -1 ? first : first.slice(0, apart)).join(sep) || sep;
}
type Item = {
  readonly file: string;
  /** Where it is in the folder that is made, with `/`. */
  readonly page: string;
  readonly title: string;
};
function itemsOf(files: readonly string[]): Item[] {
  const whole = [...new Set(files.map((file) => resolve(file)))];
  const common = commonOf(whole);
  const names = whole.map((file) => relative(common, file).split(sep).join('/'));
  const plain = names.map((name) => name.replace(/\.[^./]+$/u, ''));
  return whole.map((file, i) => {
    const [name = '', short = ''] = [names[i], plain[i]];
    const same = plain.filter((one) => one.toLowerCase() === short.toLowerCase());
    // `index.html` is the list, and two files can differ only in their endings
    const isFree = same.length === 1 && short.toLowerCase() !== 'index';
    return { file, title: name, page: `${isFree ? short : name}.html` };
  });
}

type Seen = {
  readonly item: Item;
  readonly diagram: Diagram;
  readonly before?: Diagram | undefined;
  readonly isNew: boolean;
  readonly changes: readonly Change[];
};
async function look(item: Item, since: string | undefined): Promise<Seen> {
  const file = relative('.', item.file);
  if (since === undefined) return { item, diagram: await opened(file), isNew: false, changes: [] };
  const before = await earlier(file, since).catch((error: unknown) => {
    // The commit has no such file, or one that is no drawing
    if (error instanceof ToldError || error instanceof DiagramError) return undefined;
    throw error;
  });
  if (before === undefined) return { item, diagram: await opened(file), isNew: true, changes: [] };
  const { now, changes } = await changesSince(file, since);
  return { item, diagram: now, before, isNew: false, changes };
}

const POLICY = "default-src 'none';style-src 'unsafe-inline'";
const STYLE = [
  ':root{color-scheme:light dark}',
  'body{max-width:44rem;margin:2rem auto;padding:0 1rem;font:16px/1.6 system-ui,sans-serif}',
  'h1{font-size:1.25rem}ul{padding:0;list-style:none}li{border-block-end:1px solid light-dark(#e2e2e8,#3a3a44)}',
  'li a{display:flex;flex-wrap:wrap;gap:0 .75rem;align-items:baseline;padding:.6rem .25rem;color:inherit;text-decoration:none;overflow-wrap:anywhere}',
  'li a:hover{background:light-dark(#f4f4f8,#2a2a33)}',
  'small{color:light-dark(#5f5f6b,#a9a9b8)}',
  'mark{padding:0 .4rem;font-size:.8125rem;color:inherit;background:light-dark(#fdebd3,#5a3d14);border-radius:4px}',
].join('');
const addressOf = (page: string): string => page.split('/').map(encodeURIComponent).join('/');
/** `+1 ~2 −0`: how many things are new, changed and gone. */
function markOf({ isNew, changes }: Seen): string {
  if (isNew) return ' <mark>NEW</mark>';
  if (changes.length === 0) return '';
  const count = (kind: Change['kind']): string =>
    String(changes.filter((one) => one.kind === kind).length);
  return ` <mark>+${count('new')} ~${count('changed')} −${count('gone')}</mark>`;
}
function listOf(title: string, all: readonly Seen[]): string {
  const rows = all.map((seen) => {
    const { item, diagram } = seen;
    const pages = diagram.pages.length < 2 ? [] : diagram.pages.map(({ name }) => name);
    return `<li><a href="${addressOf(item.page)}"><span>${svgText(item.title)}</span>${markOf(seen)}<small>${svgText(pages.join(' · '))}</small></a></li>`;
  });
  return [
    '<!doctype html>',
    '<html>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${POLICY}">`,
    '<meta name="viewport" content="width=device-width">',
    `<title>${svgText(title)}</title>`,
    `<style>${STYLE}</style>`,
    `<h1>${svgText(title)}</h1>`,
    `<ul>${rows.join('\n')}</ul>`,
    '</html>\n',
  ].join('\n');
}

/** An app brings files of its own: its manifest, its icons, and the script that keeps it for when there is no network. */
const forApp = (html: string): string =>
  html.replace(
    /(?<start>http-equiv="Content-Security-Policy" content=")(?<policy>[^"]*)/u,
    (_, start: string, policy: string) => {
      const own = policy
        .replace(/script-src |$/u, (found) =>
          found === '' ? ";script-src 'self'" : `${found}'self' `,
        )
        .replace('img-src ', "img-src 'self' ");
      const pictures = own.includes('img-src') ? '' : ";img-src 'self'";
      return `${start}${own}${pictures};manifest-src 'self';worker-src 'self';connect-src 'self'`;
    },
  );

async function htmlOf(seen: Seen, home: string | undefined): Promise<string> {
  const { item, diagram, before, changes } = seen;
  const name = basename(item.file);
  if (before !== undefined && changes.length > 0)
    return pageWith(await emptyPage(), { name, diagram, earlier: before, home });
  const { diagram: small } = await cutFonts(diagram);
  return drawHtml(small, { title: name, embed: false, home });
}

/** Writes the folder, and says what is in it. */
export async function folder(names: readonly string[], options: FolderOptions): Promise<string> {
  const { out, since, app, icon } = options;
  const lists = await Promise.all(names.map(drawingsIn));
  const items = itemsOf(lists.flat());
  if (items.length === 0) throw new ToldError(`there is no drawing in ${names.join(', ')}`);
  const all = await Promise.all(items.map((item) => look(item, since)));
  await clear(out);
  const [only, ...others] = all;
  const isOne = only !== undefined && others.length === 0;
  const pages = isOne
    ? [{ page: 'index.html', html: await htmlOf(only, undefined) }]
    : [
        { page: 'index.html', html: listOf(app ?? basename(resolve(out)), all) },
        ...(await Promise.all(
          all.map(async (seen) => {
            const { page } = seen.item;
            const home = posix.relative(posix.dirname(page), 'index.html');
            return { page, html: await htmlOf(seen, home) };
          }),
        )),
      ];
  await Promise.all(
    pages.map(({ page, html }) => {
      const made = html.replace(/<meta charset="utf-8"[^>]*>/u, (found) => `${found}${MADE}`);
      return put(join(out, page), app === undefined ? made : forApp(made));
    }),
  );
  if (app !== undefined) await install(out, app, icon);
  const news = all.filter(({ isNew, changes }) => isNew || changes.length > 0);
  return [
    `${out}: ${String(all.length)} ${all.length === 1 ? 'drawing' : 'drawings'}`,
    ...(since === undefined ? [] : [`${String(news.length)} not as at ${since}`]),
    ...(app === undefined ? [] : ['it can be installed as an app, once a server has it (https)']),
  ].join('\n');
}

async function install(out: string, name: string, icon: string | undefined): Promise<void> {
  // okeru takes a file, and this one goes away again
  const own = join(out, '.icon.png');
  if (icon === undefined) {
    await mkdir(out, { recursive: true });
    await writeFile(own, await appIcon());
  }
  try {
    const { warnings } = await finish(out, {
      base: './',
      icon: resolve(icon ?? own),
      manifest: { name, start_url: './', scope: './', display: 'standalone' },
      leaveOut: (path) => path.endsWith('.icon.png'),
    });
    warnings.forEach((warning) => {
      process.stderr.write(`${warning}\n`);
    });
  } catch (error) {
    throw new ToldError(error instanceof Error ? error.message : 'the app was not made', {
      cause: error,
    });
  } finally {
    await rm(own, { force: true });
  }
}
