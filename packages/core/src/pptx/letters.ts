/** The text of a shape in a PowerPoint file: its lines with their signs, and the look of the letters. */
import { dropOf, sizeOf } from '../draw/text';
import type { XmlElement } from '../file/xml';
import { lineLooks, signsOf, SIGN_GAP, STEP } from '../lists';
import type { RichText, Run, TextLook } from '../model';
import type { Sides } from '../stack';
import { cased } from '../textFlow';
import type { SlideTheme } from '../theme';
import { colorOf, emu, filled, points, share, x } from './parts';

export type Lettering = {
  readonly theme: SlideTheme | undefined;
  /** The style that the color of the text goes by. */
  readonly style?: string | undefined;
  readonly alpha?: number;
  /** Where the letters lead when they are pressed. */
  readonly link?: XmlElement | undefined;
};

/** What a line height of 100 % is in PowerPoint, in sizes of the letters. */
const FULL = 1.2;
const NUMBERS = ['arabicPeriod', 'alphaLcPeriod', 'romanLcPeriod'];

/** Each line of a text with its pieces. */
function linesOf(text: RichText): Run[][] {
  const lines: Run[][] = [[]];
  text.forEach((run) => {
    run.text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part !== '') lines.at(-1)?.push({ ...run, text: part });
    });
  });
  return lines;
}

/** The font: that of the titles or of the texts of the theme by what it is there, so that it follows the theme. */
export function typefaceOf(
  family: string,
  theme: SlideTheme | undefined,
  isTitle: boolean,
): string {
  const { title, body } = theme?.fonts ?? {};
  if (isTitle && family === title) return '+mj-lt';
  return family === body ? '+mn-lt' : family === title ? '+mj-lt' : family;
}

/** The names of the lines under letters. */
const UNDERS = { plain: 'sng', double: 'dbl', dotted: 'dotted', dashed: 'dash', wavy: 'wavy' };
function lettersOf(
  name: 'a:rPr' | 'a:endParaRPr',
  run: Run,
  look: TextLook,
  { theme, style, alpha = 1, link }: Lettering,
  isTitle: boolean,
): XmlElement {
  const { color, back, family = look.family } = run;
  const drop = dropOf(run, look);
  // The format makes raised and lowered letters smaller by itself
  const size = run.level === undefined ? sizeOf(run, look) : (run.size ?? look.size);
  const font = typefaceOf(family, theme, isTitle);
  return x(
    name,
    {
      sz: Math.max(100, points(size)),
      b: run.bold ?? look.bold,
      i: run.italic ?? look.italic,
      u: (run.underline ?? look.underline) ? UNDERS[look.underlineAs ?? 'plain'] : undefined,
      strike: (run.strike ?? look.strike) ? 'sngStrike' : undefined,
      cap: look.letterCase === 'upper' ? 'all' : undefined,
      spc: look.letterSpacing === 0 ? undefined : points(look.letterSpacing),
      baseline: drop === 0 ? undefined : drop > 0 ? -25_000 : 30_000,
    },
    filled(
      colorOf(color ?? look.color, {
        alpha,
        theme,
        style: color === undefined ? style : undefined,
      }),
    ),
    back === undefined ? undefined : x('a:highlight', {}, colorOf(back)),
    x('a:latin', { typeface: font }),
    // Letters of East Asia have a font of their own, which the theme chooses by the language
    font.startsWith('+') ? x('a:ea', { typeface: font.replace('-lt', '-ea') }) : undefined,
    name === 'a:rPr' ? link : undefined,
  );
}

export type Written = {
  readonly text: RichText;
  readonly look: TextLook;
  /** Free room at each side, in pixels. */
  readonly inset: Sides;
  /** How much of their size the letters keep to have room. */
  readonly shrunk?: number;
  /** The height of the shape goes by the text. */
  readonly grows?: boolean;
  readonly isTitle?: boolean;
};

/** The element `name` with a text in it. */
export function textBody(
  name: 'p:txBody' | 'a:txBody',
  written: Written,
  how: Lettering,
): XmlElement {
  const { text, look, inset, shrunk = 1, grows = false, isTitle = false } = written;
  const looks = lineLooks(text);
  const signs = signsOf(looks);
  const lines = linesOf(text).map((runs, i) => {
    const { list, depth = 0 } = looks[i] ?? {};
    const steps = signs[i]?.steps ?? 0;
    const size = runs[0] === undefined ? look.size : sizeOf(runs[0], look);
    const indent = list === undefined ? 0 : (STEP - SIGN_GAP / 2) * size;
    const algn = { left: 'l', center: 'ctr', right: 'r' }[runs[0]?.align ?? look.align];
    const gap = i === 0 ? 0 : (look.paragraphGap ?? 0);
    const style = x(
      'a:pPr',
      {
        marL: emu(steps * STEP * size),
        indent: -emu(indent),
        lvl: depth === 0 ? undefined : depth,
        algn: look.justified === true && algn === 'l' ? 'just' : algn,
      },
      x('a:lnSpc', {}, x('a:spcPct', { val: share(look.lineHeight / FULL) })),
      x('a:spcBef', {}, x('a:spcPts', { val: points(gap) })),
      x('a:spcAft', {}, x('a:spcPts', { val: 0 })),
      list === undefined ? x('a:buNone') : x('a:buFont', { typeface: 'Arial' }),
      list === 'number'
        ? x('a:buAutoNum', { type: NUMBERS[depth % NUMBERS.length] })
        : list === 'dot'
          ? x('a:buChar', { char: signs[i]?.sign })
          : undefined,
    );
    let goesOn = false;
    const pieces = runs.map((run) => {
      const { letterCase } = look;
      const said = letterCase === 'upper' ? run.text : cased(run.text, letterCase, goesOn);
      goesOn = /\p{L}$/u.test(run.text);
      return x('a:r', {}, lettersOf('a:rPr', run, look, how, isTitle), x('a:t', {}, said));
    });
    const end = lettersOf('a:endParaRPr', { text: '' }, look, how, isTitle);
    return x('a:p', {}, style, ...pieces, pieces.length === 0 ? end : undefined);
  });
  const fitting =
    look.long === 'shrink'
      ? x('a:normAutofit', { fontScale: shrunk < 1 ? share(shrunk) : undefined })
      : x(grows ? 'a:spAutoFit' : 'a:noAutofit');
  // A cell of a table says these things of itself
  const isCell = name === 'a:txBody';
  const body = isCell
    ? x('a:bodyPr')
    : x(
        'a:bodyPr',
        {
          vert: look.sideways ? 'vert270' : undefined,
          // What has no room ends in “…”, and is still there when the shape is made larger
          vertOverflow: look.long === 'cut' ? 'ellipsis' : undefined,
          wrap: look.wraps ? 'square' : 'none',
          lIns: emu(inset.left),
          tIns: emu(inset.top),
          rIns: emu(inset.right),
          bIns: emu(inset.bottom),
          rtlCol: false,
          anchor: { top: 't', middle: 'ctr', bottom: 'b' }[look.valign],
        },
        fitting,
      );
  return x(name, {}, body, x('a:lstStyle'), ...lines);
}
