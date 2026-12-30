/** The text of a shape or a line as marks. */
import type { Box, Point, PointOn, Unit } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import { SIGN_GAP } from '../lists';
import type { RichText, Run, TextLook } from '../model';
import { fontStyle, isOwnUnderline, isVertical, lettersLines } from '../textFlow';
import { gridMarks } from './columns';
import { broken, dropOf, familyOf, sizeOf, type Measure } from './text';
import { heightOf, isTab, type TextLine } from './textLines';
import { linesInRoom, roomIn } from './textRoom';
import { underline } from './underlines';
import { asAcross, boxAcross, turnedDown, uprightAt, withUpright } from './vertical';

const ANCHORS = { left: 'start', center: 'middle', right: 'end' } as const;

const isUnder = (run: Run, look: TextLook): boolean => run.underline ?? look.underline;
/** The lines that fonts have. One of another kind is drawn by itself: see underlines.ts. */
const decoration = (run: Run, look: TextLook): string | undefined =>
  lettersLines(
    {
      underline: !isOwnUnderline(look) && isUnder(run, look),
      strike: run.strike ?? look.strike,
    },
    {},
  );

/** `dy` is how far it stands below the piece before it. */
export const pieceMark = (run: Run, text: string, look: TextLook, dy = 0): Mark =>
  mark(
    'tspan',
    {
      dy: dy === 0 ? undefined : tidy(dy),
      'font-family': run.family === undefined ? undefined : familyOf(run.family),
      'font-size': run.level === undefined ? run.size : tidy(sizeOf(run, look)),
      'font-weight': run.bold === undefined ? undefined : run.bold ? 'bold' : 'normal',
      'font-style': run.italic === undefined ? undefined : run.italic ? 'italic' : 'normal',
      fill: run.color,
      'text-decoration': decoration(run, look),
    },
    [text],
  );

/** How the letters of a text are drawn, unless a piece says it otherwise. */
export const lettersOf = (look: TextLook): Mark['attrs'] => ({
  'font-family': familyOf(look.family),
  'font-size': look.size,
  'font-weight': look.bold ? 'bold' : look.weight,
  'font-style': look.italic ? 'italic' : undefined,
  'letter-spacing': look.letterSpacing === 0 ? undefined : look.letterSpacing,
  style: fontStyle(look),
  fill: look.color,
  'xml:space': 'preserve',
});

/** A line with formulas or tabs in it: each piece has a place of its own, as we know how wide they are. */
function piecesMarks({ pieces }: TextLine, look: TextLook, left: number, base: number): Mark[] {
  let x = left;
  return pieces.flatMap((piece) => {
    const { run, text, width, size, formula, drop = 0 } = piece;
    const y = base + drop;
    const at = x;
    x += width;
    if (text.trim() === '' && decoration(run, look) === undefined) return [];
    if (piece.isUpright === true) {
      const { transform, ...spot } = uprightAt(piece, at, y);
      const letter = pieceMark(run, text, { ...look, underline: false, strike: false });
      return mark('g', { transform }, [
        mark('text', { ...spot, 'text-anchor': 'middle', ...lettersOf(look) }, [letter]),
      ]);
    }
    if (formula === undefined)
      return mark('text', { x: at, y, ...lettersOf(look) }, [
        pieceMark(run, text, look, dropOf(run, look)),
      ]);
    const color = run.color ?? look.color;
    return mark(
      'g',
      {
        transform: `translate(${String(tidy(at))} ${String(tidy(y))}) scale(${String(size / 1000)})`,
        fill: color,
        stroke: color,
        'stroke-width': 0,
        role: 'img',
        'aria-label': text,
      },
      formula.marks,
    );
  });
}

/** What stands behind some of the letters of a line. */
function backsOf({ pieces }: TextLine, look: TextLook, left: number, base: number): Mark[] {
  let x = left;
  return pieces.flatMap(({ run, width, size, drop = 0 }) => {
    const at = x;
    x += width;
    if (run.back === undefined) return [];
    const box = {
      x: tidy(at),
      y: tidy(base + drop + dropOf(run, look) - size * 0.95),
      width: tidy(width),
    };
    return [backMark({ ...box, height: tidy(size * 1.2) }, run.back)];
  });
}
function undersOf({ pieces }: TextLine, look: TextLook, left: number, base: number): Mark[] {
  if (!isOwnUnderline(look)) return [];
  let x = left;
  return pieces.flatMap(({ run, width, size, formula, drop = 0 }) => {
    const at = x;
    x += width;
    if (formula !== undefined || width === 0 || !isUnder(run, look)) return [];
    const below = { x: at, base: base + drop + dropOf(run, look), width };
    return [underline(look, below, size, run.color ?? look.color)];
  });
}
function lettersMark(
  { pieces }: TextLine,
  look: TextLook,
  { x, base, align }: { x: number; base: number; align: TextLook['align'] },
): Mark {
  let drop = 0;
  return mark(
    'text',
    { x, y: base, 'text-anchor': ANCHORS[align], ...lettersOf(look) },
    pieces.map(({ run, text: written }, i) => {
      const isLast = i === pieces.length - 1;
      // The signs of Unicode say it everywhere: the attribute `direction` turns the anchors around, too
      const text =
        look.direction === 'rtl'
          ? `${i === 0 ? '\u{2067}' : ''}${written}${isLast ? '\u{2069}' : ''}`
          : written;
      const before = drop;
      drop = dropOf(run, look);
      return pieceMark(run, text, look, drop - before);
    }),
  );
}
/** How much of the way in shows where the letters begin, are in the middle, or end. */
const FROM = { left: 1, center: 0.5, right: 0 } as const;
/** The dot or the number of a list, which ends just before the text. */
function signMarks({ sign }: TextLine, look: TextLook, left: number, base: number): Mark[] {
  if (sign === undefined) return [];
  const { size = look.size, color, family, bold, italic } = sign.run;
  const run = { text: sign.text, size, color, family, bold, italic };
  const at = { x: tidy(left - SIGN_GAP * look.size), y: base, 'text-anchor': 'end' };
  const plain = { ...look, underline: false, strike: false };
  return [mark('text', { ...at, ...lettersOf(look) }, [pieceMark(run, sign.text, plain)])];
}
/** `room` is from where to where the lines go: those of a text that runs over it stay beside each other. */
function linesMarks(
  lines: readonly TextLine[],
  look: TextLook,
  { top, room }: { top: number; room: { x: number; width: number } },
): Mark[] {
  let y = top;
  // Behind all letters, as a cell can reach over several lines
  const grids: Mark[] = [];
  const letters = lines.flatMap((line) => {
    const [from, base] = [y, y + line.base];
    y += line.height;
    if (line.isRule) {
      const middle = tidy(from + (line.above + line.height) / 2);
      const d = `M${String(tidy(room.x))} ${String(middle)}H${String(tidy(room.x + room.width))}`;
      const stroke = line.pieces[0]?.run.color ?? look.color;
      return [mark('path', { d, fill: 'none', stroke, 'stroke-width': 1 })];
    }
    // In a table it is said of each cell
    const align = line.pieces.some(isTab) ? look.align : (line.pieces[0]?.run.align ?? look.align);
    const x = room.x + { left: 0, center: room.width / 2, right: room.width }[align];
    const before = { left: 0, center: line.width / 2, right: line.width }[align];
    const left = x - before + line.indent;
    grids.push(...gridMarks(line, left - line.indent, from));
    const backs = [
      ...backsOf(line, look, left, base),
      ...undersOf(line, look, left, base),
      ...signMarks(line, look, left, base),
    ];
    const isApart =
      line.isSpread ||
      line.pieces.some(
        ({ formula, text, isUpright }) =>
          formula !== undefined || text === '\t' || isUpright === true,
      );
    if (isApart) return [...backs, ...piecesMarks(line, look, left, base)];
    return [...backs, lettersMark(line, look, { x: x + line.indent * FROM[align], base, align })];
  });
  return [...grids, ...letters];
}

type TextArea = {
  /** Where the first letter of the text may stand, from the corner of the shape. */
  readonly area: Box;
  readonly lines: readonly TextLine[];
  /** With smaller letters, where there was no room for them. */
  readonly look: TextLook;
  /** The box around the lines themselves. */
  readonly around: Box;
};

/** Where the text of a box goes, and how it is broken. */
function textArea(text: RichText, asked: TextLook, box: Box, measure: Measure): TextArea {
  const { inset } = asked;
  const area = {
    x: box.x + inset.left,
    y: box.y + inset.top,
    ...roomIn(asked, box),
  };
  const { look, lines } = linesInRoom({ text, look: asked }, area, measure);
  const height = heightOf(lines);
  const width = Math.max(0, ...lines.map((line) => line.width));
  const y = {
    top: area.y,
    middle: area.y + (area.height - height) / 2,
    bottom: area.y + area.height - height,
  }[look.valign];
  const x = {
    left: area.x,
    center: area.x + (area.width - width) / 2,
    right: area.x + area.width - width,
  }[look.align];
  return { area, lines, look, around: { x, y, width, height } };
}

/** The box a text beside a shape is written in: as large as the shape, and next to it. */
const besideBox = (box: Box, beside: Point): Box => ({
  ...box,
  x: box.x + beside.x * box.width,
  y: box.y + beside.y * box.height,
});

/** The box around the text of a shape, where it is written the usual way. */
export const textAround = (text: RichText, look: TextLook, box: Box, measure: Measure): Box =>
  textArea(text, look, besideBox(box, look.beside), measure).around;

/** How far below the upper edge of the box the letters of the first line stand. */
export function firstBase(text: RichText, look: TextLook, box: Box, measure: Measure): number {
  const { around, lines } = textArea(text, look, besideBox(box, look.beside), measure);
  return around.y - box.y + (lines[0]?.base ?? 0);
}

export function boxText(text: RichText, asked: TextLook, box: Box, measure: Measure): Mark[] {
  if (text.length === 0 || asked.unseen === true) return [];
  const outer = besideBox(box, asked.beside);
  if (isVertical(asked) && !asked.sideways) {
    const across = asAcross(asked);
    const { area, lines, look, around } = textArea(text, across, boxAcross(outer), measure);
    const down = lines.map((line) => withUpright(line, look, measure));
    const inOrder = asked.direction === 'vertical-lr' ? down.toReversed() : down;
    return [
      turnedDown(outer, [
        ...behind(look, around),
        ...linesMarks(inOrder, look, { top: around.y, room: area }),
      ]),
    ];
  }
  const { area, lines, look, around } = textArea(text, asked, outer, measure);
  const marks = [
    ...behind(look, around),
    ...linesMarks(lines, look, { top: around.y, room: area }),
  ];
  if (!look.sideways) return marks;
  // Written in a box that lies on its side, around the same corner, and turned up from there
  return [
    mark(
      'g',
      {
        transform: `translate(${String(outer.x)} ${String(outer.y + outer.height)}) rotate(-90) translate(${String(-outer.x)} ${String(-outer.y)})`,
      },
      marks,
    ),
  ];
}
/** What stands behind the whole of a text. */
const behind = ({ back, edge }: TextLook, box: Box): Mark[] => {
  if (box.width === 0 || (back === undefined && edge === undefined)) return [];
  const { x, y, width, height } = box;
  return [mark('rect', { x, y, width, height, fill: back ?? 'none', stroke: edge })];
};
const backMark = ({ x, y, width, height }: Box, fill: string): Mark =>
  mark('rect', { x, y, width, height, fill });

/** The text of a line, around a point on it. */
export const widthOf = (text: RichText, look: TextLook, measure: Measure): number =>
  Math.max(0, ...broken(text, look, measure).map((line) => line.width));
export function lineText<U extends Unit>(
  text: RichText,
  look: TextLook,
  at: PointOn<U>,
  measure: Measure,
): Mark[] {
  if (text.length === 0 || look.unseen === true) return [];
  const lines = broken(text, look, measure);
  const width = Math.max(0, ...lines.map((line) => line.width));
  const height = heightOf(lines);
  const shift = { left: 1, center: 0, right: -1 }[look.align];
  const box = { x: at.x - width / 2 + (shift * width) / 2, y: at.y - height / 2, width, height };
  return [...behind(look, box), ...linesMarks(lines, look, { top: box.y, room: box })];
}
