/** Tables of a PowerPoint file. Most of how a cell looks is said by the style of the table, for each part of it. */
import { ThingId, sure } from '../brands';
import { newShape } from '../file/fresh';
import { el, type XmlElement } from '../file/xml';
import type { Shape } from '../model';
import { CELL, CELL_LINES, ROW, TABLE } from '../shapes/tables';
import { fillBy, fillIn, strokeIn, strokeOf, type Filling, type Stroke } from './deckLooks';
import type { DeckWork } from './deckPart';
import { linkIn, type About } from './deckShapes';
import type { Space } from './deckSpace';
import { toldIn, type Told } from './deckText';
import { allIn, into, isOn, pixels, saying } from './deckXml';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
type Side = (typeof SIDES)[number];
const LINES: Readonly<Record<Side, string>> = {
  top: 'lnT',
  right: 'lnR',
  bottom: 'lnB',
  left: 'lnL',
};

const paint = (name: string, tint?: string): XmlElement =>
  el('solidFill', {}, [
    el('schemeClr', { val: name }, tint === undefined ? [] : [el('tint', { val: tint })]),
  ]);
const ruled = (name: string, width: string): XmlElement =>
  el(name, {}, [el('ln', { w: width }, [paint('lt1')])]);
const partOf = (
  name: string,
  fill: XmlElement,
  borders: readonly XmlElement[],
  letters: readonly [color: string, bold: string] = ['lt1', 'on'],
): XmlElement =>
  el(name, {}, [
    el('tcTxStyle', { b: letters[1] }, [el('schemeClr', { val: letters[0] })]),
    el('tcStyle', {}, [el('tcBdr', {}, borders), el('fill', {}, [fill])]),
  ]);
/** The look that PowerPoint gives a new table. Files name it and do not always say what it is. */
const USUAL = el('tblStyle', {}, [
  partOf(
    'wholeTbl',
    paint('accent1', '20000'),
    ['left', 'right', 'top', 'bottom', 'insideH', 'insideV'].map((side) => ruled(side, '12700')),
    ['dk1', 'off'],
  ),
  el('band1H', {}, [el('tcStyle', {}, [el('fill', {}, [paint('accent1', '40000')])])]),
  partOf('lastCol', paint('accent1'), []),
  partOf('firstCol', paint('accent1'), []),
  partOf('lastRow', paint('accent1'), [ruled('top', '38100')]),
  partOf('firstRow', paint('accent1'), [ruled('bottom', '38100')]),
]);
const BLACK_LINES = ['left', 'right', 'top', 'bottom', 'insideH', 'insideV'].map((side) =>
  el(side, {}, [
    el('ln', { w: '12700' }, [el('solidFill', {}, [el('schemeClr', { val: 'tx1' })])]),
  ]),
);
/** Those that say that there is no look: without lines, and with thin ones. */
const PLAIN: Readonly<Record<string, XmlElement>> = {
  '{2D5ABB26-0587-4C30-8999-92F81FD0307C}': el('tblStyle', {}),
  '{5940675A-B579-460E-94D1-54222C63F5DA}': el('tblStyle', {}, [
    el('wholeTbl', {}, [el('tcStyle', {}, [el('tcBdr', {}, BLACK_LINES)])]),
  ]),
};
function styleFor(table: XmlElement, known: XmlElement | undefined): XmlElement | undefined {
  const name = into(table, 'tblPr', 'tableStyleId');
  const id = saying(name).trim();
  if (id === '') return undefined;
  return (
    allIn(known, 'tblStyle').find(({ attrs }) => attrs['styleId'] === id) ?? PLAIN[id] ?? USUAL
  );
}

type Spot = {
  readonly row: number;
  readonly column: number;
  readonly rows: number;
  readonly columns: number;
};
/** A part of the style that a cell belongs to, and which sides of the cell are at the edge of that part. */
type Part = { readonly look: XmlElement; readonly ends: Readonly<Record<Side, boolean>> };
/** The parts of the style that a cell belongs to, the one that counts most first. */
function partsAt(
  table: XmlElement,
  style: XmlElement | undefined,
  { row, column, rows, columns }: Spot,
): Part[] {
  const { attrs = {} } = into(table, 'tblPr') ?? {};
  const has = (name: string): boolean => isOn(attrs[name]);
  const outer = {
    top: row === 0,
    bottom: row === rows - 1,
    left: column === 0,
    right: column === columns - 1,
  };
  const lying = { ...outer, top: true, bottom: true };
  const standing = { ...outer, left: true, right: true };
  const bandRow = row - (has('firstRow') ? 1 : 0);
  const bandColumn = column - (has('firstCol') ? 1 : 0);
  const asked: (readonly [string, boolean, Part['ends']])[] = [
    ['firstRow', has('firstRow') && outer.top, lying],
    ['lastRow', has('lastRow') && outer.bottom, lying],
    ['firstCol', has('firstCol') && outer.left, standing],
    ['lastCol', has('lastCol') && outer.right, standing],
    [bandRow % 2 === 0 ? 'band1H' : 'band2H', has('bandRow') && bandRow >= 0, lying],
    [bandColumn % 2 === 0 ? 'band1V' : 'band2V', has('bandCol') && bandColumn >= 0, standing],
    ['wholeTbl', true, outer],
  ];
  return asked.flatMap(([name, isIn, ends]) => {
    const look = isIn ? into(style, name) : undefined;
    return look === undefined ? [] : [{ look, ends }];
  });
}

const isSeen = (stroke: Stroke | undefined): boolean => stroke?.look.stroke !== undefined;
/** The line at a side of a cell: its own, or the one that a part of the style has there. */
function lineAt(
  side: Side,
  own: XmlElement | undefined,
  parts: readonly Part[],
  { painter }: DeckWork,
): Stroke | undefined {
  const said = into(own, LINES[side]);
  if (said !== undefined && fillIn(said, painter) !== undefined) return strokeIn([said], painter);
  const inside = side === 'top' || side === 'bottom' ? 'insideH' : 'insideV';
  const found = parts
    .map(({ look, ends }) => into(look, 'tcStyle', 'tcBdr', ends[side] ? side : inside))
    .find((one) => one !== undefined);
  return found && strokeOf([into(found, 'ln')], into(found, 'lnRef'), painter);
}
function fillAt(
  own: XmlElement | undefined,
  parts: readonly Part[],
  { painter }: DeckWork,
): Filling | undefined {
  return (
    fillIn(own, painter) ??
    parts
      .map(({ look }) => {
        const style = into(look, 'tcStyle');
        return fillIn(into(style, 'fill'), painter) ?? fillBy(into(style, 'fillRef'), painter);
      })
      .find((one) => one !== undefined)
  );
}
function toldAt(cell: XmlElement, parts: readonly Part[], work: DeckWork): Told {
  const own = into(cell, 'tcPr');
  const { marL, marR, marT, marB, anchor, vert } = own?.attrs ?? {};
  const styles = parts
    .map(({ look }) => into(look, 'tcTxStyle'))
    .filter((one) => one !== undefined);
  const bold = styles.map(({ attrs }) => attrs['b']).find((one) => one !== undefined);
  const colored = styles.find((one) => work.theme.inkIn(one) !== undefined);
  const given = { lIns: marL, rIns: marR, tIns: marT, bIns: marB, anchor, vert };
  const attrs = Object.fromEntries(
    Object.entries(given).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
  const body = into(cell, 'txBody');
  return toldIn(body, {
    theme: work.theme,
    styleOf: work.painter.styleOf,
    styles: [into(body, 'lstStyle'), work.usual],
    bodies: [el('bodyPr', attrs)],
    letters: el(
      'rPr',
      bold === 'on' ? { b: '1' } : {},
      colored === undefined ? [] : [el('solidFill', {}, colored.children)],
    ),
    linkOf: (link) => linkIn(link, work),
  });
}

const spanIn = (cell: XmlElement, name: string): number =>
  Math.max(1, Math.trunc(Number(cell.attrs[name] ?? 1)) || 1);
const sum = (all: readonly number[]): number => all.reduce((one, other) => one + other, 0);

/** The table with its rows and cells, each in the one before. */
export function tableFrom(
  table: XmlElement,
  { id, parent, box, about }: { id: ThingId; parent: ThingId; box: Shape['box']; about: About },
  by: Space['by'],
  work: DeckWork,
): Shape[] {
  const widths = allIn(into(table, 'tblGrid'), 'gridCol').map(
    ({ attrs }) => (pixels(attrs['w']) ?? 0) * by.x,
  );
  const lines = allIn(table, 'tr');
  const heights = lines.map(({ attrs }) => (pixels(attrs['h']) ?? 0) * by.y);
  const size = { width: sum(widths), height: sum(heights) };
  const cells = lines.map((line) => allIn(line, 'tc').slice(0, widths.length));
  const style = styleFor(table, work.tableStyles);
  const partsOf = (row: number, column: number): Part[] =>
    partsAt(table, style, { row, column, rows: lines.length, columns: widths.length });
  const drawn = cells.map((all, row) =>
    all.map((cell, column) => {
      const [own, parts] = [into(cell, 'tcPr'), partsOf(row, column)];
      const lineOn = (side: Side): Stroke | undefined => lineAt(side, own, parts, work);
      return {
        top: lineOn('top'),
        right: lineOn('right'),
        bottom: lineOn('bottom'),
        left: lineOn('left'),
      };
    }),
  );
  const whole = newShape(TABLE, parent, { ...box, ...size });
  const rowIdOf = (row: number): ThingId => sure(ThingId, `${id}-${String(row + 1)}`);
  const cellOf = (cell: XmlElement, row: number, column: number): Shape => {
    const height = heights[row] ?? 0;
    const rowId = rowIdOf(row);
    const [across, down] = [spanIn(cell, 'gridSpan'), spanIn(cell, 'rowSpan')];
    const own = { width: widths[column] ?? 0, height };
    const parts = partsOf(row, column);
    const [last, right] = [row + down - 1, column + across - 1];
    // The line between two cells is that of either, and both have to know of it here
    const sides: Record<Side, Stroke | undefined> = {
      top: pick(drawn[row]?.[column]?.top, drawn[row - 1]?.[column]?.bottom),
      left: pick(drawn[row]?.[column]?.left, drawn[row]?.[column - 1]?.right),
      bottom: pick(
        drawn[last]?.[column]?.bottom ?? drawn[row]?.[column]?.bottom,
        drawn[last + 1]?.[column]?.top,
      ),
      right: pick(
        drawn[row]?.[right]?.right ?? drawn[row]?.[column]?.right,
        drawn[row]?.[right + 1]?.left,
      ),
    };
    const seen = SIDES.flatMap((side) => {
      const stroke = sides[side];
      return stroke !== undefined && isSeen(stroke) ? [stroke] : [];
    });
    // A cell has one look for its lines: the one that most of them have
    const count = (one: Stroke): number =>
      seen.filter(({ look }) => JSON.stringify(look) === JSON.stringify(one.look)).length;
    const stroke = seen.toSorted((a, b) => count(b) - count(a))[0];
    const told = toldAt(cell, parts, work);
    const fill = fillAt(into(cell, 'tcPr'), parts, work);
    const base = newShape(CELL, rowId, {
      x: sum(widths.slice(0, column)),
      y: 0,
      width: sum(widths.slice(column, column + across)),
      height: sum(heights.slice(row, row + down)),
    });
    const isCovered = isOn(cell.attrs['hMerge']) || isOn(cell.attrs['vMerge']);
    const isMerged = across > 1 || down > 1;
    const hidden = Object.fromEntries(
      SIDES.flatMap((side) => (isSeen(sides[side]) ? [] : [[side, 0]])),
    );
    const styled = {
      ...(fill?.style === undefined ? {} : { fill: fill.style }),
      ...(stroke?.style === undefined ? {} : { stroke: stroke.style }),
      ...(told.style === undefined ? {} : { color: told.style }),
    };
    return {
      ...base,
      id: sure(ThingId, `${rowId}-${String(column + 1)}`),
      hidden: isCovered,
      box: isCovered ? { ...base.box, ...own } : base.box,
      ...(isMerged || isCovered ? { otherSize: own } : {}),
      params: {
        ...base.params,
        ...hidden,
        ...(across > 1 ? { colspan: across } : {}),
        ...(down > 1 ? { rowspan: down } : {}),
      },
      text: told.text,
      ...(told.link === undefined ? {} : { link: told.link }),
      ...(Object.keys(styled).length === 0 ? {} : { styled }),
      look: { ...base.look, ...fill?.look, fill: fill?.look.fill, ...stroke?.look },
      textLook: { ...base.textLook, ...told.look },
    };
  };
  const rowOf = (height: number, row: number): Shape => {
    const y = sum(heights.slice(0, row));
    const line = newShape(ROW, id, { x: 0, y, width: size.width, height });
    return { ...line, id: rowIdOf(row), look: { ...line.look, stroke: undefined } };
  };
  const inside = cells.flatMap((all, row) => all.map((cell, column) => cellOf(cell, row, column)));
  const look = { ...whole.look, fill: undefined, stroke: undefined };
  const params = { ...whole.params, startSize: 0, [CELL_LINES]: 1 };
  return [{ ...whole, ...about, id, params, look }, ...heights.map(rowOf), ...inside];
}
/** Of the two that say something of a line, the one that shows one. */
const pick = (a: Stroke | undefined, b: Stroke | undefined): Stroke | undefined =>
  isSeen(a) ? a : isSeen(b) ? b : (a ?? b);
