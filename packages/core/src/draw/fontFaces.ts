/** The fonts of drawings in a page of the browser, so that it can write with them. */
import { bytesOf } from '../bytes';
import { fontFace, fontsIn, type FontFile } from '../fontFile';
import type { Diagram } from '../model';
import { fontRulesIn, fontsCame } from './webFonts';

type Face = { readonly font: FontFile; readonly isThere: Promise<boolean> };
const known = new WeakMap<Document, Map<string, Face>>();
const keyOf = ({ id, family, weight, italic, file }: FontFile): string =>
  [id, family, weight, String(italic), String(file.length)].join('\n');

async function read(page: Document, font: FontFile): Promise<boolean> {
  const { family, weight, italic, file } = font;
  try {
    const bytes = bytesOf(file.slice(file.indexOf(',') + 1));
    const face = new FontFace(family, bytes, { weight, style: italic ? 'italic' : 'normal' });
    page.fonts.add(face);
    await face.load();
    fontsCame();
    return true;
  } catch {
    // The texts are then in another font, as where a font is not on the computer
    return false;
  }
}
/** Tells whether there is one now that was not there before. */
async function readFontFaces(page: Document, fonts: readonly FontFile[] = []): Promise<boolean> {
  if (fonts.length === 0 || typeof FontFace === 'undefined') return false;
  const faces = known.get(page) ?? new Map<string, Face>();
  known.set(page, faces);
  const found = fonts.map((font) => {
    const before = faces.get(keyOf(font));
    if (before !== undefined) return before.isThere;
    const face = { font, isThere: read(page, font) };
    faces.set(keyOf(font), face);
    return face.isThere;
  });
  const all = await Promise.all(found);
  return all.includes(true);
}
/** Reads the fonts of a drawing whenever it has others, and draws the texts anew. */
export function fontReader(
  page: Document,
  editor: () => { readonly diagram: () => Diagram; readonly renew: () => void },
  signal: AbortSignal,
): () => void {
  let last: readonly FontFile[] | undefined;
  const start = async (fonts: readonly FontFile[] | undefined): Promise<void> => {
    if ((await readFontFaces(page, fonts)) && !signal.aborted) editor().renew();
  };
  return () => {
    const { fonts } = editor().diagram();
    if (fonts === last) return;
    last = fonts;
    void start(fonts);
  };
}
/** The style for a picture in the page, which knows nothing of the fonts of the page itself. */
export const facesFor = (page: Document, text: string): string => {
  const all = [...(known.get(page)?.values() ?? [])].map(({ font }) => font);
  return `${fontsIn(text, all)
    .map((font) => fontFace(font))
    .join('')}${fontRulesIn(text)}`;
};
