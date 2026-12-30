/**
 * Fonts from the web. They are fetched only when somebody has said so (`loadFonts` does not ask), and only the parts with the
 * letters that are written. What was fetched is kept, so that a picture can carry it: one loads nothing by itself.
 */
import { array, maxLength, pipe, safeParse, string } from 'valibot';

import { plain, type Diagram, type Page, type Thing } from '../model';
import { soundSource } from '../textFlow';

type Range = readonly [from: number, to: number];
/** One file of a font, as the CSS of a site tells of it. */
export type FontPart = {
  readonly url: string;
  readonly weight: string;
  readonly style: string;
  /** The letters that are in it. Left out, all that the font has. */
  readonly ranges: readonly Range[] | undefined;
};
type Loaded = FontPart & { readonly family: string; readonly data: string };
/** A font that a drawing asks for, and the letters that it writes with it. */
export type WantedFont = {
  readonly family: string;
  readonly source: string;
  readonly letters: ReadonlySet<number>;
};

/** A font for Japanese in one file has a few of them. */
const LARGEST = 30_000_000;
const MOST_PARTS = 5000;

const loaded = new Map<string, Loaded>();
const parts = new Map<string, Promise<readonly FontPart[]>>();
const listeners = new Set<() => void>();
let age = 0;
/** Another number when letters may be of another width than before. */
export const fontsAge = (): number => age;
/** Calls this whenever fonts have come. The answer ends that. */
export function onFonts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Fonts have come: what was measured and kept was in others. */
export function fontsCame(): void {
  age += 1;
  listeners.forEach((listener) => listener());
}

const HEX = /^U\+(?<from>[\da-f?]{1,6})(?:-(?<to>[\da-f]{1,6}))?$/iu;
export function rangesIn(text: string): Range[] {
  return text.split(',').flatMap((one): Range[] => {
    const { from, to } = HEX.exec(one.trim())?.groups ?? {};
    if (from === undefined) return [];
    const [first, last] = [from.replaceAll('?', '0'), to ?? from.replaceAll('?', 'f')];
    return [[Number.parseInt(first, 16), Number.parseInt(last, 16)]];
  });
}
const ruleOf = (block: string, name: string): string | undefined =>
  new RegExp(String.raw`(?:^|[;{\s])${name}\s*:\s*(?<value>[^;}]+)`, 'iu')
    .exec(block)
    ?.groups?.['value']?.trim();
/** The files that a style sheet has for its fonts. Only those of `https:` are among them. */
export function partsIn(css: string): FontPart[] {
  return [...css.matchAll(/@font-face\s*\{[^}]*\}/giu)].slice(0, MOST_PARTS).flatMap(([block]) => {
    const url = soundSource(/url\(\s*["']?(?<url>[^"')]+)/iu.exec(block)?.groups?.['url']);
    if (url === undefined) return [];
    const [weight = '400', style = 'normal'] = ['font-weight', 'font-style'].map((name) =>
      /^[\w ]+$/u.exec(ruleOf(block, name) ?? '')?.at(0),
    );
    const range = ruleOf(block, 'unicode-range');
    return [{ url, weight, style, ranges: range === undefined ? undefined : rangesIn(range) }];
  });
}

const has = ({ ranges }: FontPart, letters: ReadonlySet<number>): boolean =>
  ranges === undefined ||
  [...letters].some((letter) => ranges.some(([from, to]) => letter >= from && letter <= to));

/** The site learns nothing of the page, and gets no cookie. */
async function fetched(url: string): Promise<Response> {
  const answer = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!answer.ok) throw new Error(`${String(answer.status)} for a font`);
  return answer;
}
async function readParts(source: string): Promise<readonly FontPart[]> {
  const isFile = /\.(?:woff2?|ttf|otf)$/iu.test(new URL(source).pathname);
  if (isFile) return [{ url: source, weight: 'normal', style: 'normal', ranges: undefined }];
  const answer = await fetched(source);
  const found = partsIn(await answer.text());
  if (found.length === 0) throw new Error('no font there');
  return found;
}
function partsOf(source: string): Promise<readonly FontPart[]> {
  const known = parts.get(source);
  if (known !== undefined) return known;
  const read = async (): Promise<readonly FontPart[]> => {
    try {
      return await readParts(source);
    } catch (error) {
      // It can be asked for again
      parts.delete(source);
      throw error;
    }
  };
  const asked = read();
  parts.set(source, asked);
  return asked;
}

const dataOf = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      const { result } = reader;
      if (typeof result === 'string') {
        // Browsers see by themselves which kind of font it is
        resolve(`data:application/octet-stream;base64,${result.slice(result.indexOf(',') + 1)}`);
      } else reject(new Error('the font could not be read'));
    });
    reader.addEventListener('error', () => reject(new Error('the font could not be read')));
    reader.readAsDataURL(blob);
  });
const rangeText = (ranges: readonly Range[]): string =>
  ranges.map(([from, to]) => `U+${from.toString(16)}-${to.toString(16)}`).join(',');

async function loadPart(family: string, part: FontPart): Promise<boolean> {
  const key = `${family}\n${part.url}`;
  if (loaded.has(key)) return false;
  const answer = await fetched(part.url);
  const blob = await answer.blob();
  if (blob.size > LARGEST) throw new Error('the font is too large');
  const letters = await blob.arrayBuffer();
  const face = new FontFace(family, letters, {
    weight: part.weight,
    style: part.style,
    ...(part.ranges === undefined ? {} : { unicodeRange: rangeText(part.ranges) }),
  });
  await face.load();
  const data = await dataOf(blob);
  if (loaded.has(key)) return false;
  document.fonts.add(face);
  loaded.set(key, { ...part, family, data });
  return true;
}

/** Fetches what is not there yet. The answer has the families that could not be had. */
export async function loadFonts(wanted: readonly WantedFont[]): Promise<readonly string[]> {
  const outcomes = await Promise.all(
    wanted.map(async ({ family, source, letters }) => {
      try {
        const all = await partsOf(source);
        const needed = all.filter((part) => has(part, letters));
        const news = await Promise.all(needed.map((part) => loadPart(family, part)));
        return { family, isNew: news.includes(true), failed: false };
      } catch {
        return { family, isNew: false, failed: true };
      }
    }),
  );
  if (outcomes.some(({ isNew }) => isNew)) fontsCame();
  return outcomes.flatMap(({ family, failed }) => (failed ? [family] : []));
}

/** The letters of a thing, large and small, as its look can change that. Nobody changes a thing, only makes another one. */
const written = new WeakMap<Thing, ReadonlySet<number>>();
function lettersOf(thing: Thing): ReadonlySet<number> {
  const known = written.get(thing);
  if (known !== undefined) return known;
  const text = plain(thing.text);
  const all = `${text}${text.toUpperCase()}${text.toLowerCase()}`;
  const made = new Set(Array.from(all, (letter) => letter.codePointAt(0) ?? 0));
  written.set(thing, made);
  return made;
}
/** What every font from the web is asked for: numbers and names can be put into a text later. */
const PLAIN = Array.from({ length: 95 }, (_, i) => i + 32);

function wantedIn(things: readonly Thing[]): WantedFont[] {
  const found = new Map<string, WantedFont & { readonly letters: Set<number> }>();
  things.forEach((thing) => {
    const { family, fontSource: source } = thing.kind === 'layer' ? {} : thing.textLook;
    if (family === undefined || source === undefined) return;
    const key = `${family}\n${source}`;
    const one = found.get(key) ?? { family, source, letters: new Set(PLAIN) };
    lettersOf(thing).forEach((letter) => {
      one.letters.add(letter);
    });
    found.set(key, one);
  });
  return [...found.values()];
}
export const fontsOf = ({ pages }: Diagram): WantedFont[] =>
  wantedIn(pages.flatMap(({ things }) => things));

const ruleFor = ({ family, weight, style, ranges, data }: Loaded): string => {
  const range = ranges === undefined ? '' : `unicode-range:${rangeText(ranges)};`;
  return `@font-face{font-family:"${family.replaceAll(/["\\<>{}]/gu, '')}";font-weight:${weight};font-style:${style};${range}src:url(${data})}`;
};
/** The same for one text, as it is written into a picture. */
export function fontRulesIn(text: string): string {
  if (loaded.size === 0) return '';
  const letters = new Set(Array.from(text, (letter) => letter.codePointAt(0) ?? 0));
  return [...loaded.values()]
    .filter((part) => text.includes(part.family) && has(part, letters))
    .map((part) => ruleFor(part))
    .join('');
}
/** The fonts of the page that have come, as CSS with the fonts in it. Nothing where there are none. */
export function fontRules({ things }: Pick<Page, 'things'>): string | undefined {
  if (loaded.size === 0) return undefined;
  const wanted = wantedIn(things);
  const rules = [...loaded.values()].flatMap((part) => {
    const one = wanted.find(({ family }) => family === part.family);
    return one === undefined || !has(part, one.letters) ? [] : [ruleFor(part)];
  });
  return rules.length === 0 ? undefined : rules.join('');
}

const Hosts = pipe(array(pipe(string(), maxLength(300))), maxLength(1000));
/** The sites that fonts may come from, as the browser has kept them; none where that cannot be read. */
export function fontHostsFrom(text: string | null): readonly string[] {
  try {
    const read = safeParse(Hosts, JSON.parse(text ?? '[]'));
    return read.success ? read.output : [];
  } catch {
    return [];
  }
}
