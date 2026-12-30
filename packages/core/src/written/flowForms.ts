/** The forms of the shapes in flowcharts of Mermaid: how brackets and names tell them. */

export type Bracket = {
  readonly open: string;
  readonly close: string;
  readonly shape: string;
  readonly flipped: boolean;
};
/** The longer ones first: `[(` begins with `[`. */
const SIGNS: readonly (readonly [open: string, close: string, shape: string, flipped?: boolean])[] =
  [
    ['(((', ')))', 'doubleEllipse'],
    ['((', '))', 'circle'],
    ['([', '])', 'terminator'],
    ['(-', '-)', 'ellipse'],
    ['(', ')', 'roundedRectangle'],
    ['[[', ']]', 'process'],
    ['[(', ')]', 'cylinder'],
    ['[/', '/]', 'parallelogram'],
    ['[/', String.raw`\]`, 'trapezoid'],
    ['[\\', String.raw`\]`, 'parallelogram', true],
    ['[\\', '/]', 'manualOperation'],
    ['[', ']', 'rectangle'],
    ['{{', '}}', 'hexagon'],
    ['{', '}', 'rhombus'],
    ['>', ']', 'step'],
  ];
export const BRACKETS: readonly Bracket[] = SIGNS.map(([open, close, shape, flipped = false]) => ({
  open,
  close,
  shape,
  flipped,
}));
/** The names in `A@{ shape: … }`, by our form. */
const NAMED: Readonly<Record<string, string>> = {
  card: 'card notch-rect notched-rectangle',
  cloud: 'cloud bang',
  collate: 'collate hourglass',
  curlyBracket: 'brace brace-l comment braces brace-r',
  parallelogram: 'lean-r in-out lean-right lean-l lean-left out-in input',
  cylinder:
    'cyl cylinder database db h-cyl das horizontal-cylinder lin-cyl disk lined-cylinder datastore data-store',
  rhombus: 'diam decision diamond question',
  delay: 'delay half-rounded-rectangle',
  display: 'curv-trap curved-trapezoid display',
  internalStorage: 'win-pane internal-storage window-pane',
  document: 'doc document lin-doc lined-document tag-doc tagged-document refdoc',
  multiDocument: 'docs documents st-doc stacked-document',
  roundedRectangle: 'rounded event task',
  triangle: 'tri extract triangle',
  folder: 'folder directory',
  loopLimit: 'notch-pent loop-limit notched-pentagon',
  manualInput: 'sl-rect manual-input sloped-rectangle',
  manualOperation:
    'trap-t inv-trapezoid manual trapezoid-top flip-tri flipped-triangle manual-file',
  trapezoid: 'trap-b priority trapezoid trapezoid-bottom',
  tape: 'flag paper-tape',
  person: 'person',
  hexagon: 'hex hexagon prepare action',
  circle: 'circle circ sm-circ small-circle start f-circ filled-circle junction',
  doubleEllipse: 'dbl-circ double-circle fr-circ framed-circle stop',
  dataStorage: 'bow-rect bow-tie-rectangle stored-data',
  process:
    'fr-rect framed-rectangle subproc subprocess subroutine lin-rect lin-proc lined-process lined-rectangle shaded-process tool',
  sumEllipse: 'cross-circ crossed-circle summary',
  terminator: 'stadium pill terminal',
  text: 'text',
};
/** Our form by each of the names. */
export const SHAPES: ReadonlyMap<string, string> = new Map(
  Object.entries(NAMED).flatMap(([shape, names]) => names.split(' ').map((name) => [name, shape])),
);
/** The first name that Mermaid has for a form of ours. */
export const mermaidName = (shape: string): string | undefined => NAMED[shape]?.split(' ')[0];
