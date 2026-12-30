/** The texts of a PowerPoint file. What a text does not say of itself, its place on the layout and the master say. */
import type { Color, StyleId } from '../brands';
import type { XmlElement } from '../file/xml';
import type { Run, TextLook } from '../model';
import { joined } from '../runs';
import type { Sides } from '../stack';
import type { DeckTheme, Ink, StyleOf } from './deckColors';
import {
  allIn,
  fromPoints,
  into,
  isOn,
  letterSize,
  partFrom,
  pixels,
  saying,
  tidy,
} from './deckXml';

export type TextSource = {
  readonly theme: DeckTheme;
  readonly styleOf: StyleOf;
  /** What gives the looks of the levels, the nearest first: the lists of styles of the shape, its place and the master. */
  readonly styles: readonly (XmlElement | undefined)[];
  /** The same for the room around the text. */
  readonly bodies: readonly (XmlElement | undefined)[];
  /** How the letters look where neither the text nor its shape says it. */
  readonly letters?: XmlElement | undefined;
  readonly isTitle?: boolean;
  /** The address behind a link in the text. */
  readonly linkOf: (link: XmlElement | undefined) => string | undefined;
};
export type Told = {
  readonly text: readonly Run[];
  readonly look: Omit<TextLook, 'back' | 'beside'>;
  /** How much of the letters is there. */
  readonly alpha: number;
  readonly style: StyleId | undefined;
  readonly link: string | undefined;
};

type Letters = Pick<
  TextLook,
  'size' | 'family' | 'bold' | 'italic' | 'underline' | 'strike' | 'letterSpacing' | 'underlineAs'
> & {
  readonly ink: Ink | undefined;
  readonly back: Color | undefined;
  readonly level: 'sub' | 'sup' | undefined;
  readonly isUpper: boolean;
  readonly link: string | undefined;
};
type Piece = { readonly text: string; readonly letters: Letters };
type Line = {
  readonly pieces: readonly Piece[];
  readonly end: Letters;
  readonly align: 'left' | 'center' | 'right';
  readonly justified: boolean;
  readonly list: Run['list'];
  readonly depth: number;
  readonly lineHeight: number;
  readonly before: number;
  readonly after: number;
};

/** What a line height of 100 % is in PowerPoint, in sizes of the letters. */
const FULL = 1.2;
const DEEPEST = 8;
const STANDARD_SIZE = 24;
const ALIGN = { l: 'left', ctr: 'center', r: 'right', just: 'left', dist: 'left' } as const;
const VALIGN = { t: 'top', ctr: 'middle', b: 'bottom', just: 'top', dist: 'middle' } as const;
const isKey = <T extends object>(key: string | undefined, of: T): key is keyof T & string =>
  key !== undefined && Object.hasOwn(of, key);

type Asked = readonly (XmlElement | undefined)[];
/** The first of them that has something to say. */
const first = <T>(of: Asked, ask: (one: XmlElement) => T | undefined): T | undefined =>
  of.map((one) => one && ask(one)).find((one) => one !== undefined);
const attr = (of: Asked, name: string): string | undefined => first(of, ({ attrs }) => attrs[name]);

/** `dashLongHeavy`, `dotDash` and others are the nearest one of ours. */
const underlineFor = (name = ''): TextLook['underlineAs'] =>
  (
    [
      ['dbl', 'double'],
      ['wav', 'wavy'],
      ['dotted', 'dotted'],
      ['d', 'dashed'],
    ] as const
  ).find(([start]) => name.startsWith(start))?.[1];

function lettersOf(own: Asked, { theme, linkOf }: TextSource): Letters {
  const pressed = first(own, (one) => into(one, 'hlinkClick'));
  const link = linkOf(pressed);
  const linked = theme.inkIn({
    name: '',
    attrs: {},
    children: [{ name: 'schemeClr', attrs: { val: 'hlink' }, children: [] }],
  });
  const said = first(own, (one) => theme.inkIn(into(one, 'solidFill')));
  const typeface = first(own, (one) => theme.font(into(one, 'latin')?.attrs['typeface'] ?? ''));
  const baseline = partFrom(attr(own, 'baseline')) ?? 0;
  const isLinked = link !== undefined;
  return {
    size: letterSize(attr(own, 'sz')) ?? STANDARD_SIZE,
    family: typeface ?? theme.font('+mn-lt') ?? 'Helvetica',
    bold: isOn(attr(own, 'b')),
    italic: isOn(attr(own, 'i')),
    underline: isLinked || (attr(own, 'u') ?? 'none') !== 'none',
    underlineAs: underlineFor(attr(own, 'u')),
    strike: (attr(own, 'strike') ?? 'noStrike') !== 'noStrike',
    letterSpacing: fromPoints(attr(own, 'spc')) ?? 0,
    ink: isLinked ? (linked ?? said) : said,
    back: first(own, (one) => theme.inkIn(into(one, 'highlight')))?.color,
    level: baseline === 0 ? undefined : baseline > 0 ? 'sup' : 'sub',
    isUpper: attr(own, 'cap') === 'all',
    link,
  };
}

const NUMBERED = new Set(['buAutoNum']);
const POINTED = new Set(['buChar', 'buBlip']);
function listFor(own: Asked): Run['list'] {
  const sign = first(own, (one) =>
    allIn(one).find(({ name }) => name === 'buNone' || NUMBERED.has(name) || POINTED.has(name)),
  )?.name;
  if (sign === undefined || sign === 'buNone') return undefined;
  return NUMBERED.has(sign) ? 'number' : 'dot';
}
/** The room that a paragraph has above or below, or the height of its lines, in pixels. */
function spacing(own: Asked, name: string, size: number): number | undefined {
  const of = first(own, (one) => into(one, name));
  const part = partFrom(into(of, 'spcPct')?.attrs['val']);
  return part === undefined ? fromPoints(into(of, 'spcPts')?.attrs['val']) : part * size * FULL;
}

/** The lines of a paragraph: a line break in it begins another one, without a sign of its own. */
function linesOf(paragraph: XmlElement, source: TextSource): Line[] {
  const { styles, letters: usual } = source;
  const own = into(paragraph, 'pPr');
  const depth = Math.min(DEEPEST, Math.max(0, Math.trunc(Number(own?.attrs['lvl'] ?? 0)) || 0));
  const levels = styles.map(
    (one) => into(one, `lvl${String(depth + 1)}pPr`) ?? into(one, 'defPPr'),
  );
  const asked = [own, ...levels];
  // The shape itself comes before its theme, and that before what all texts have in common
  const [near, ...far] = levels.map((one) => into(one, 'defRPr'));
  const lettersFor = (one: XmlElement | undefined): Letters =>
    lettersOf([one, near, usual, ...far], source);
  const end = lettersFor(into(paragraph, 'endParaRPr'));
  const split: Piece[][] = [[]];
  allIn(paragraph).forEach((one) => {
    if (one.name === 'br') split.push([]);
    if (one.name !== 'r' && one.name !== 'fld') return;
    const letters = lettersFor(into(one, 'rPr'));
    // A vertical tab is a line break too, as some programs write it
    const parts = saying(into(one, 't')).replaceAll('\v', '\n').split('\n');
    parts.forEach((text, i) => {
      if (i > 0) split.push([]);
      if (text !== '') split.at(-1)?.push({ text, letters });
    });
  });
  const algn = attr(asked, 'algn') ?? 'l';
  const hasText = split.some((pieces) => pieces.length > 0);
  const list = hasText ? listFor(asked) : undefined;
  const size = split[0]?.[0]?.letters.size ?? end.size;
  const isIn = (pixels(attr(asked, 'marL')) ?? 0) > 0;
  const steps = listFor(asked) === undefined ? (isIn ? depth : 0) : depth + 1;
  return split.map((pieces, i): Line => ({
    pieces,
    end,
    align: isKey(algn, ALIGN) ? ALIGN[algn] : 'left',
    justified: algn === 'just' || algn === 'dist',
    list: i === 0 ? list : undefined,
    depth: i === 0 && list !== undefined ? depth : steps,
    lineHeight: (spacing(asked, 'lnSpc', size) ?? size * FULL) / size,
    before: i === 0 ? (spacing(asked, 'spcBef', size) ?? 0) : 0,
    after: i === split.length - 1 ? (spacing(asked, 'spcAft', size) ?? 0) : 0,
  }));
}

/** How letters look, where that is not as in the whole text. */
function differing(letters: Letters, whole: Letters): Omit<Run, 'text'> {
  const { ink, back, level } = letters;
  const color = ink?.color;
  return {
    ...(letters.bold === whole.bold ? {} : { bold: letters.bold }),
    ...(letters.italic === whole.italic ? {} : { italic: letters.italic }),
    ...(letters.underline === whole.underline ? {} : { underline: letters.underline }),
    ...(letters.strike === whole.strike ? {} : { strike: letters.strike }),
    ...(letters.size === whole.size ? {} : { size: tidy(letters.size) }),
    ...(letters.family === whole.family ? {} : { family: letters.family }),
    ...(color === undefined || color === whole.ink?.color ? {} : { color }),
    ...(back === undefined ? {} : { back }),
    ...(level === undefined ? {} : { level }),
  };
}

function insetIn(bodies: Asked): Sides {
  const room = (name: string, standard: number): number =>
    tidy(pixels(attr(bodies, name)) ?? standard);
  return {
    top: room('tIns', 4.8),
    right: room('rIns', 9.6),
    bottom: room('bIns', 4.8),
    left: room('lIns', 9.6),
  };
}

const BLACK: Ink = { color: '#000000', alpha: 1 };
/** What is written in an element of the slide, and how it looks. */
export function toldIn(body: XmlElement | undefined, source: TextSource): Told {
  const bodies = [into(body, 'bodyPr'), ...source.bodies];
  const lines = allIn(body, 'p').flatMap((paragraph) => linesOf(paragraph, source));
  const written = lines.flatMap(({ pieces }) => pieces);
  const nothing = { attrs: {}, name: 'p', children: [] };
  const [start = linesOf(nothing, source)[0]] = lines;
  const whole = written[0]?.letters ?? start?.end ?? lettersOf([], source);
  const align = start?.align ?? 'left';
  const runs = lines.flatMap(({ pieces, list, depth, ...line }, i): Run[] => {
    const of = {
      ...(list === undefined ? {} : { list }),
      ...(depth > 0 ? { depth } : {}),
      ...(line.align === align ? {} : { align: line.align }),
    };
    const said = pieces.map(({ text, letters }) => ({ text, ...differing(letters, whole), ...of }));
    if (i === lines.length - 1) return said;
    const { text: _, ...last } = said.at(-1) ?? { text: '', ...differing(line.end, whole), ...of };
    return [...said, { ...last, text: '\n' }];
  });
  // The room between two paragraphs is one number here: the largest that is asked for
  const gaps = lines.slice(1).map(({ before }, i) => before + (lines[i]?.after ?? 0));
  const gap = tidy(Math.max(0, ...gaps));
  const ink = whole.ink ?? BLACK;
  const vert = attr(bodies, 'vert') ?? 'horz';
  const anchor = attr(bodies, 'anchor') ?? 't';
  const isShrunk = first(bodies, (one) =>
    allIn(one).find(({ name }) => /^(?:norm|sp|no)Autofit$/iu.test(name)),
  );
  const isCut = attr(bodies, 'vertOverflow') === 'ellipsis';
  return {
    text: written.length === 0 ? [] : joined(runs),
    alpha: ink.alpha,
    style: source.styleOf(ink, source.isTitle),
    link: written.find(({ letters }) => letters.link !== undefined)?.letters.link,
    look: {
      size: tidy(whole.size),
      family: whole.family,
      color: ink.color,
      bold: whole.bold,
      italic: whole.italic,
      underline: whole.underline,
      strike: whole.strike,
      ...(whole.underlineAs === undefined ? {} : { underlineAs: whole.underlineAs }),
      letterSpacing: tidy(whole.letterSpacing),
      lineHeight: tidy(start?.lineHeight ?? FULL),
      align,
      valign: isKey(anchor, VALIGN) ? VALIGN[anchor] : 'top',
      wraps: attr(bodies, 'wrap') !== 'none',
      sideways: vert === 'vert270' || vert === 'vert',
      inset: insetIn(bodies),
      ...(start?.justified === true ? { justified: true } : {}),
      ...(written.length > 0 && written.every(({ letters }) => letters.isUpper)
        ? { letterCase: 'upper' }
        : {}),
      ...(gap > 0 ? { paragraphGap: gap } : {}),
      ...(isCut ? { long: 'cut' } : isShrunk?.name === 'normAutofit' ? { long: 'shrink' } : {}),
    },
  };
}
