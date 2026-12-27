/**
 * The form on paper. Its cells have a fixed place on the sheet, whatever the screen is, so it is a drawing of its own. A
 * cell only names the part whose answer it has: a question that is changed in the form is changed here too, until the
 * cell says something else.
 */
import {
  diagramFromWorkflow,
  formOf,
  type Diagram,
  type FormField,
  type StepKind,
  type WorkflowStep,
} from 'meguri/react';

import { asks } from './form';
import { say } from './words';

/** In millimeters. A sheet of the drawing has 96 pixels for an inch, as paper has in a browser. */
export const SIZES = [
  { id: 'a4', title: say('A4 upright', 'A4 縦'), width: 210, height: 297 },
  { id: 'a4-wide', title: say('A4 on its side', 'A4 横'), width: 297, height: 210 },
  { id: 'a5', title: say('A5 upright', 'A5 縦'), width: 148, height: 210 },
  { id: 'b5', title: say('B5 (JIS) upright', 'B5 縦'), width: 182, height: 257 },
] as const;
export type SheetSize = (typeof SIZES)[number];
const pixels = (length: number): number => Math.round((length * 96) / 25.4);
const slideOf = ({ width, height }: SheetSize) => ({
  width: pixels(width),
  height: pixels(height),
});
export const sizeOf = ({ pages }: Diagram): SheetSize =>
  SIZES.find((size) => slideOf(size).width === pages[0]?.slide?.width) ?? SIZES[0];

const look = { fill: 'none', stroke: 'none' };
/** The words that a cell of its own has, and the day on which it was filled in. */
export const TEXT: StepKind = {
  name: 'words',
  title: say('Words', '文字'),
  size: { width: 300, height: 40 },
  look,
  data: { frame: 'none' },
};
export const DAY: StepKind = {
  name: 'day',
  title: say('Day filled in', '入力した日'),
  size: { width: 300, height: 40 },
  look,
  data: { head: 'left', frame: 'box' },
};
const heightOf = ({ kind }: FormField): number => (kind === 'long' ? 160 : 40);
/** What the cell of a part is called. A name of a kind stays in the saved sheet, so it goes by the id. */
const nameFor = ({ id }: FormField): string => `part ${id}`;
export const partOf = (cell: WorkflowStep): string | undefined =>
  cell.kind.startsWith('part ') ? cell.kind.slice(5) : undefined;
export const cellsOf = (form: Diagram): StepKind[] =>
  formOf(form)
    .fields.filter(asks)
    .map((field) => ({
      name: nameFor(field),
      title: field.text,
      size: { width: 350, height: heightOf(field) },
      look,
      data: { head: 'left', frame: 'box' },
    }));

type Cell = {
  kind: string;
  text: string;
  data: Record<string, string>;
  box: { x: number; y: number; width: number; height: number };
};
const EDGE = 50;
/** The sheets with these cells on them, one list for each. */
export function sheetsOf(
  all: readonly (readonly Cell[])[],
  size: SheetSize,
  kinds: readonly StepKind[],
): Diagram {
  const made = all.map((cells, i) =>
    diagramFromWorkflow(
      { steps: cells.map((cell) => ({ id: crypto.randomUUID(), ...cell })), lines: [] },
      { steps: kinds, name: String(i + 1) },
    ),
  );
  return {
    kept: undefined,
    pages: made.flatMap(({ pages }) => pages.map((page) => ({ ...page, slide: slideOf(size) }))),
  };
}

/** A sheet to begin with: the parts in their order, those beside each other in the form in one line. */
export function sheetFor(form: Diagram, title: string, size: SheetSize = SIZES[0]): Diagram {
  const kinds = [TEXT, DAY, ...cellsOf(form)];
  const { columns, fields } = formOf(form);
  const { width, height } = slideOf(size);
  const room = Math.floor((width - 2 * EDGE) / 10) * 10;
  const heading = (text: string, y: number, large = false): Cell => ({
    kind: TEXT.name,
    text,
    data: large
      ? { frame: 'none', size: '22', align: 'center', bold: 'yes' }
      : { frame: 'none', size: '16', bold: 'yes' },
    box: { x: EDGE, y, width: room, height: 40 },
  });
  const day: Cell = {
    kind: DAY.name,
    text: DAY.title,
    data: { head: 'none', frame: 'none', align: 'right' },
    box: { x: EDGE + room - 300, y: EDGE + 50, width: 300, height: 30 },
  };
  /** Those that stand in one line of the form. */
  const lines: FormField[][] = [];
  fields.forEach((field) => {
    const last = lines.at(-1);
    const taken = last?.reduce((sum, { span }) => sum + span, 0) ?? columns;
    const isAlone = !asks(field) || (last?.some((one) => !asks(one)) ?? true);
    if (last === undefined || isAlone || taken + field.span > columns) lines.push([field]);
    else last.push(field);
  });
  const sheets: Cell[][] = [[heading(title, EDGE, true), day]];
  let y = EDGE + 100;
  lines.forEach((line) => {
    const high = Math.max(...line.map(heightOf));
    if (y + high > height - EDGE) {
      sheets.push([]);
      y = EDGE;
    }
    const whole = line.reduce((sum, { span }) => sum + span, 0);
    let x = EDGE;
    const cells = line.map((field, i): Cell => {
      if (!asks(field)) return heading(field.text, y);
      const wide =
        i === line.length - 1 ? EDGE + room - x : Math.round((room * field.span) / whole / 10) * 10;
      const box = { x, y, width: wide, height: high };
      x += wide;
      return { kind: nameFor(field), text: field.text, data: { head: 'left', frame: 'box' }, box };
    });
    sheets.at(-1)?.push(...cells);
    y += high;
  });
  return sheetsOf(sheets, size, kinds);
}
