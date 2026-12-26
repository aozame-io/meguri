/** How a drawing lies on sheets of paper. Lengths of paper are in millimetres, those of a drawing in CSS pixels. */

/** Width and height as they stand upright. */
export const PAPERS = {
  A5: [148, 210],
  A4: [210, 297],
  A3: [297, 420],
  'B5 (JIS)': [182, 257],
  'B4 (JIS)': [257, 364],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
  Tabloid: [279.4, 431.8],
} as const satisfies Readonly<Record<string, readonly [number, number]>>;
export type Paper = keyof typeof PAPERS;

export type PaperLook = {
  paper: Paper;
  /** `auto`: as the drawing is, wider than high or not. */
  turned: 'auto' | 'portrait' | 'landscape';
  /**
   * `one`: on one sheet, smaller where it has to be. `across`: as wide as so many sheets. `percent`: so large, on as many
   * sheets as that takes.
   */
  fit: 'one' | 'across' | 'percent';
  across: number;
  percent: number;
  margin: number;
};

export type Laid = {
  /** The sheet. */
  width: number;
  height: number;
  margin: number;
  /** What the drawing gets of each sheet, in pixels. */
  wide: number;
  high: number;
  columns: number;
  rows: number;
  scale: number;
  /** Where the drawing begins on all the sheets put together: it lies in the middle of them. */
  left: number;
  top: number;
};

const PIXELS = 96 / 25.4;
/** What a rounded number is over by does not take another sheet. */
const sheetsFor = (length: number, each: number): number =>
  Math.max(1, Math.ceil(length / each - 0.001));

/** A sheet of a page, whose sizes are in hundredths of an inch, in millimetres. */
export const mmOf = (side: number): number => side * 0.254;
export const paperFrom = (mm: number): number => Math.round(mm / 0.254);
/** The sheets that a page has itself. The picture is as large as all of them. */
export function laidAs(
  [width, height]: readonly [number, number],
  paper: { readonly width: number; readonly height: number },
): Laid {
  const scale = 0.96;
  return {
    width: mmOf(paper.width),
    height: mmOf(paper.height),
    margin: 0,
    wide: paper.width * scale,
    high: paper.height * scale,
    columns: sheetsFor(width, paper.width),
    rows: sheetsFor(height, paper.height),
    scale,
    left: 0,
    top: 0,
  };
}

/** The sheets for a drawing of that size. */
export function lay([width, height]: readonly [number, number], look: PaperLook): Laid {
  const [short, long] = PAPERS[look.paper];
  const isWide = look.turned === 'auto' ? width > height : look.turned === 'landscape';
  const [sheetWide, sheetHigh] = isWide ? [long, short] : [short, long];
  const [wide, high] = [sheetWide, sheetHigh].map((side) => (side - 2 * look.margin) * PIXELS);
  if (wide === undefined || high === undefined) throw new Error('a sheet has two sides');
  const scale = {
    one: Math.min(1, wide / width, high / height),
    across: (look.across * wide) / width,
    percent: look.percent / 100,
  }[look.fit];
  const [columns, rows] = [sheetsFor(width * scale, wide), sheetsFor(height * scale, high)];
  return {
    width: sheetWide,
    height: sheetHigh,
    margin: look.margin,
    wide,
    high,
    columns,
    rows,
    scale,
    left: (columns * wide - width * scale) / 2,
    top: (rows * high - height * scale) / 2,
  };
}

const SIDES = ['width', 'height'] as const;
/** As large as the picture says of itself. */
export const svgSize = (svg: string): [number, number] => {
  const [width = 1, height = 1] = SIDES.map((side) =>
    Number(new RegExp(`^<svg[^>]* ${side}="(?<size>[\\d.]+)"`, 'u').exec(svg)?.groups?.['size']),
  );
  return [width, height];
};
