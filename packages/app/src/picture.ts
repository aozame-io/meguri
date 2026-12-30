/** The small picture of a drawing in the list. */
import { drawSvg, writeDiagram, type Diagram, type Page } from 'meguri/preact';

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

/** The first cells of a table, as they stand in it. */
function pictureOfCells({ rows }: NonNullable<Page['cells']>): string {
  const [wide, high] = [63, 20];
  const drawn = rows.slice(0, 7).flatMap((row, i) =>
    row.slice(0, 3).map((text, j) => {
      const look = `font-size="11"${i === 0 ? ' font-weight="bold"' : ''}`;
      return `<text x="${String(j * wide + 5)}" y="${String(i * high + 14)}" ${look}>${inXml(text.slice(0, 8))}</text>`;
    }),
  );
  const lines = Array.from({ length: 7 }, (_, i) => `M0 ${String((i + 1) * high)}h190`);
  const sides = [1, 2].map((j) => `M${String(j * wide)} 0v140`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 140" font-family="sans-serif"><path d="${[...lines, ...sides].join('')}" stroke="#9994"/>${drawn.join('')}</svg>`;
}

export function pictureOf(diagram: Diagram): string | undefined {
  const cells = diagram.pages[0]?.cells;
  if (cells !== undefined) return pictureOfCells(cells);
  if (diagram.markdown?.blocks.length === 0) return pictureOfText(writeDiagram(diagram, 'md'));
  if ((diagram.pages[0]?.things.length ?? 0) > THINGS) return undefined;
  try {
    const picture = drawSvg(diagram, { fonts: false });
    return picture.length > MOST ? undefined : picture;
  } catch {
    return undefined;
  }
}
