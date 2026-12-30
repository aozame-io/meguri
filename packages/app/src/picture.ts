/** The small picture of a drawing in the list. */
import { drawSvg, writeDiagram, type Diagram } from 'meguri/preact';

/** So many letters at most: all pictures of the list are read at once. */
const MOST = 200_000;
/** With more things on the page it would be longer, and drawing it takes long. */
const THINGS = 2000;

const LINES = 6;
const LETTERS = 26;
const inXml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
/** The first lines of a text. What is in the picture is also what the list finds it by. */
function pictureOfText(text: string): string {
  const lines = text
    .replace(/^\uFEFF?---\r?\n[\s\S]*?\n---/u, '')
    .split('\n')
    .filter((line) => /[\p{L}\p{N}]/u.test(line))
    .slice(0, LINES);
  const drawn = lines.map((line, i) => {
    const isHead = line.startsWith('#');
    const look = `y="${String(26 + i * 18)}" font-size="${isHead ? '15' : '12'}"${isHead ? ' font-weight="bold"' : ''}`;
    return `<text x="16" ${look}>${inXml(
      line
        .replace(/^#+\s*/u, '')
        .trim()
        .slice(0, LETTERS),
    )}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 140" font-family="sans-serif">${drawn.join('')}</svg>`;
}

export function pictureOf(diagram: Diagram): string | undefined {
  if (diagram.markdown?.blocks.length === 0) return pictureOfText(writeDiagram(diagram, 'md'));
  if ((diagram.pages[0]?.things.length ?? 0) > THINGS) return undefined;
  try {
    const picture = drawSvg(diagram, { fonts: false });
    return picture.length > MOST ? undefined : picture;
  } catch {
    return undefined;
  }
}
