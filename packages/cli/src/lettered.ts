/**
 * Says for each letter of an SVG file which font draws it. Resvg alone looks only at the first
 * font for bold and italic letters, and takes any font for a letter that this one does not have.
 */
import { fontNamed, fontOf, fontsWith, japaneseFont, plainFont, type Font } from './fonts';

type Part = { readonly text: string; readonly families: string | undefined };
/** The tags and the texts of the file as they follow each other, and what each text asks for. */
function partsOf(svg: string): Part[] {
  const open: { readonly name: string; readonly families: string | undefined }[] = [];
  return (svg.match(/<[^>]*>|[^<]+/gu) ?? []).map((text) => {
    const last = open.at(-1);
    if (!text.startsWith('<'))
      return {
        text,
        families: open.some(({ name }) => name === 'text') ? last?.families : undefined,
      };
    if (text.startsWith('</')) open.pop();
    else if (!text.endsWith('/>'))
      open.push({
        name: /^<(?<name>[\w:-]+)/u.exec(text)?.groups?.['name'] ?? '',
        families: / font-family="(?<of>[^"]*)"/u.exec(text)?.groups?.['of'] ?? last?.families,
      });
    return { text, families: undefined };
  });
}
const namesIn = (families: string): string[] =>
  families
    .replaceAll(/&(?:quot|apos|#39);|["']/gu, '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');

/** A letter as it is written in the file, with the signs that change it. */
const LETTERS = /(?:&[^;]+;|[^&])(?:\p{M}|\u200D|(?<=\u200D).)*/gsu;
const NAMED: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
};
const letterOf = (written: string): string => {
  const code = /^&#(?<code>\d+);/u.exec(written)?.groups?.['code'];
  return code === undefined ? (NAMED[written] ?? written) : String.fromCodePoint(Number(code));
};
const isSeen = (letter: string): boolean => !/^[\s\p{C}\p{M}]/u.test(letter);

const FACE = /@font-face\{font-family:'(?<family>[^']+)'[^}]*?base64,(?<file>[^)]+)\)\}/gu;
/** The fonts that the drawing brings along, by their names. Those for the web are packed, and are not read here. */
function broughtIn(svg: string): ReadonlyMap<string, Font> {
  const files = Map.groupBy(svg.matchAll(FACE), ({ groups }) => groups?.['family'] ?? '');
  return new Map(
    [...files].flatMap(([family, all]): [string, Font][] => {
      const bytes = all.map(
        ({ groups }) => new Uint8Array(Buffer.from(groups?.['file'] ?? '', 'base64')),
      );
      const font = fontOf(bytes);
      return font === undefined ? [] : [[family.toLowerCase(), font]];
    }),
  );
}

const PICTURE =
  /<image(?<rest>[^>]*?) href="data:image\/svg\+xml,(?<text>[^"]*)"(?<more>[^>]*)\/>/gu;
/** How `drawSvg` begins: such a picture is a page of the drawing, and has no styles of its own. */
const OURS = /^<svg xmlns="[^"]*" width="[^"]*" height="[^"]*" (?<box>viewBox="[^"]*")[^>]*>/u;
/** Pages that are shown on others as part of the file itself: Resvg has no fonts for a picture in a picture. */
function unpacked(svg: string): string {
  let count = 0;
  return svg.replaceAll(PICTURE, (tag, rest: string, text: string, more: string) => {
    const inner = decodeURIComponent(text);
    const begin = OURS.exec(inner);
    if (begin === null || inner.replaceAll(FACE, '').includes('<style>.')) return tag;
    count += 1;
    // Two pages may both have an id for a gradient
    const own = inner.replaceAll(
      /(?<before> id="|url\(#|href="#)(?=[^")])/gu,
      `$<before>in${String(count)}-`,
    );
    const box = begin.groups?.['box'] ?? '';
    return `<svg${rest}${more} ${box}>${unpacked(own.slice(own.indexOf('>') + 1))}`;
  });
}

export type Lettered = {
  readonly drawn: string;
  readonly files: readonly Uint8Array[];
  /** Letters that no font here has. The picture shows empty boxes for them. */
  readonly missing: readonly string[];
};
export async function lettered(whole: string): Promise<Lettered> {
  const svg = unpacked(whole);
  const brought = broughtIn(svg);
  const parts = partsOf(svg.replaceAll(FACE, ''));
  const texts = parts.flatMap(({ text, families }) =>
    families === undefined ? [] : [{ text, families }],
  );
  const plain = await plainFont();
  const asked = new Map(
    await Promise.all(
      [...new Set(texts.map(({ families }) => families))].map(async (families) => {
        const names = namesIn(families);
        const own = brought.get(names[0]?.toLowerCase() ?? '');
        return [families, own ?? (await fontNamed(names)) ?? plain] as const;
      }),
    ),
  );
  const fontIn = (families: string): Font => asked.get(families) ?? plain;
  const others: Font[] = [plain];
  const lacking = (): string[] => {
    const all = texts.flatMap(({ text, families }) =>
      (text.match(LETTERS) ?? [])
        .map(letterOf)
        .filter(
          (letter) =>
            isSeen(letter) && ![fontIn(families), ...others].some(({ has }) => has(letter)),
        ),
    );
    return [...new Set(all)];
  };
  if (lacking().length > 0) others.push(await japaneseFont());
  others.push(...(await fontsWith(lacking())));

  const spelled = ({ text, families }: Part): string => {
    if (families === undefined) return text;
    const fonts = [fontIn(families), ...others];
    const runs: { font: Font | undefined; text: string }[] = [];
    (text.match(LETTERS) ?? []).forEach((written) => {
      const letter = letterOf(written);
      const last = runs.at(-1);
      // A space goes with what is before it
      const font = isSeen(letter) ? fonts.find(({ has }) => has(letter)) : (last?.font ?? fonts[0]);
      if (last !== undefined && last.font === font) last.text += written;
      else runs.push({ font, text: written });
    });
    return runs
      .map((run) =>
        run.font === undefined
          ? run.text
          : `<tspan font-family="${run.font.family}">${run.text}</tspan>`,
      )
      .join('');
  };
  // For a letter that a font does not have, Resvg takes the first that has it. If that one had all letters of the text, it
  // would draw all of them: ours, which have only Latin or only Japanese ones, come first
  const used = new Set([...others, ...asked.values()]);
  return {
    drawn: parts.map(spelled).join(''),
    files: [...used].flatMap(({ files }) => files),
    missing: lacking(),
  };
}
