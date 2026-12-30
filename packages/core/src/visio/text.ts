/** What is written in a shape, and how. */
import type { Color } from '../brands';
import { elementsOf, textIn, type XmlElement } from '../file/xml';
import { TEXT_LOOK, type RichText, type Run, type TextLook } from '../model';
import { INCH, type Paints } from './look';
import type { Rows, Sheet } from './sheet';

export type Written = { readonly text: RichText; readonly look: TextLook };

const has = (row: Rows | undefined, name: string, bit: number): boolean =>
  Math.trunc((row?.number(name) ?? 0) / bit) % 2 === 1;

type Letters = Pick<TextLook, 'bold' | 'italic' | 'underline' | 'strike' | 'color' | 'size'>;
function lettersOf(row: Rows | undefined, themed: Color | undefined, { palette }: Paints): Letters {
  const said = row?.text('Color');
  return {
    bold: has(row, 'Style', 1),
    italic: has(row, 'Style', 2),
    underline: has(row, 'Style', 4),
    strike: row?.number('Strikethru') === 1,
    color: (said === 'Themed' ? themed : palette(said)) ?? TEXT_LOOK.color,
    size: Math.min(
      1000,
      Math.max(1, Math.round((row?.number('Size', 1 / 9) ?? 1 / 9) * INCH * 10) / 10),
    ),
  };
}

/** The pieces of a text, each with the number of the row that says how it looks. */
function piecesOf(element: XmlElement): { text: string; row: string; paragraph: string }[] {
  const pieces: { text: string; row: string; paragraph: string }[] = [];
  let [row, paragraph] = ['0', '0'];
  element.children.forEach((node) => {
    if (typeof node === 'string') pieces.push({ text: node, row, paragraph });
    else if (node.name === 'cp') row = node.attrs['IX'] ?? row;
    else if (node.name === 'pp') paragraph = node.attrs['IX'] ?? paragraph;
    else if (node.name === 'fld') pieces.push({ text: textIn(node), row, paragraph });
  });
  pieces.forEach((piece) => {
    piece.text = piece.text.replaceAll(/\r\n?|\u2028/gu, '\n');
  });
  return pieces.filter(({ text }) => text !== '');
}

const ALIGNS = ['left', 'center', 'right'] as const;
const VALIGNS = ['top', 'middle', 'bottom'] as const;

const rowOf = (rows: readonly Rows[] | undefined, name: string | undefined): Rows | undefined =>
  rows?.find((row) => row.name === name) ?? rows?.[0];

export function writtenIn(
  own: readonly XmlElement[],
  sheet: Sheet,
  paints: Paints,
  isLine: boolean,
): Written | undefined {
  const [element] = own.flatMap((one) => elementsOf(one, 'Text').slice(0, 1));
  if (element === undefined || sheet.number('HideText') === 1) return undefined;
  const pieces = piecesOf(element);
  // A line break at the end is there for every text
  const last = pieces.at(-1);
  if (last?.text.endsWith('\n') === true) last.text = last.text.slice(0, -1);
  if (pieces.every(({ text }) => text.trim() === '')) return undefined;
  const [characters, paragraphs] = ['Character', 'Paragraph'].map(
    (name) => sheet.sections(name).at(0)?.rows ?? [],
  );
  const themed = paints.theme?.font(sheet, isLine);
  const [first] = pieces;
  const all = lettersOf(rowOf(characters, first?.row), themed, paints);
  const usual = new Map<string, unknown>(Object.entries(all));
  const runOf = ({ text, row }: (typeof pieces)[number]): Run => {
    const now = Object.entries(lettersOf(rowOf(characters, row), themed, paints));
    return {
      text,
      ...Object.fromEntries(now.filter(([name, value]) => usual.get(name) !== value)),
    };
  };
  const text = pieces.filter((piece) => piece.text !== '').map(runOf);
  const row = rowOf(characters, first?.row);
  const family = row?.text('Font') ?? '';
  const paragraph = rowOf(paragraphs, first?.paragraph);
  const back = sheet.text('TextBkgnd');
  return {
    text,
    look: {
      ...TEXT_LOOK,
      ...all,
      family: /^(?:|\d+|Themed)$/u.test(family) ? TEXT_LOOK.family : family,
      align: ALIGNS[paragraph?.number('HorzAlign', 1) ?? 1] ?? 'left',
      valign: VALIGNS[sheet.number('VerticalAlign', 1)] ?? 'middle',
      // One more than the number of the color; 0 is none
      back:
        back === undefined || back === '0' || sheet.number('TextBkgndTrans') >= 0.99
          ? undefined
          : (paints.palette(back) ??
            (Number(back) > 0 ? paints.palette(String(Number(back) - 1)) : undefined)),
    },
  };
}
