/** What a text does beyond how its letters look. All of it is left out where a text is as usual. */
import type { Color } from './brands';

export const LETTER_CASES = ['upper', 'lower', 'title'] as const;
export type LetterCase = (typeof LETTER_CASES)[number];
/** What the line under the letters looks like, if it is not a plain one. */
export const UNDERLINES = ['double', 'dotted', 'dashed', 'wavy'] as const;
export const LONG_TEXTS = ['shrink', 'cut'] as const;
/** The words of `writing-mode` and `direction` in CSS. Vertical lines begin at the right with `vertical-rl`. */
export const DIRECTIONS = ['vertical-rl', 'vertical-lr', 'rtl'] as const;
export type TextFlow = {
  /** Which way it is written, if not from the left to the right. */
  readonly direction?: (typeof DIRECTIONS)[number] | undefined;
  /** Its lines reach from one edge to the other, but for the last of each paragraph. */
  readonly justified?: boolean | undefined;
  /** How the letters are shown; they stay as they were typed. */
  readonly letterCase?: LetterCase | undefined;
  /** The kind of the lines under the letters, where there are any. */
  readonly underlineAs?: (typeof UNDERLINES)[number] | undefined;
  /** More room between the paragraphs, in pixels. */
  readonly paragraphGap?: number | undefined;
  /** How thick the letters are where they are not bold: 100 is thin, 400 as usual, 900 black. */
  readonly weight?: number | undefined;
  /** How far in the first line of each paragraph begins, in pixels. */
  readonly firstIndent?: number | undefined;
  /** Its lines are about as long as each other, rather than the last one short. */
  readonly evened?: boolean | undefined;
  /** No room above the capitals of the first line, nor below what the last one stands on. */
  readonly trimmed?: boolean | undefined;
  /** The line under the letters: how thick it is and how far below them, in pixels, and its color. */
  readonly underlineThick?: number | undefined;
  readonly underlineBelow?: number | undefined;
  readonly underlineColor?: Color | undefined;
  /** Other forms that the font has for its letters, by their OpenType names: `tnum zero -liga`. One with `-` is turned off. */
  readonly letterForms?: string | undefined;
  /** The axes of a variable font: `wdth 80, slnt -5`. */
  readonly axes?: string | undefined;
  /** Where the font is on the web: a style sheet or the font itself. Left out, it is one of the device. */
  readonly fontSource?: string | undefined;
  /** What happens to a text that its shape has no room for: smaller letters, or “…” at its end. Else it stands over. */
  readonly long?: (typeof LONG_TEXTS)[number] | undefined;
  /**
   * It goes along the line of its shape, or along the line that it stands on: from 0 at the beginning to 1 at the end is where it
   * is. A closed line begins at the middle of the lower side. Left out, it stands in its box.
   */
  readonly along?: number | undefined;
  /** How far from that line the letters stand, in pixels. */
  readonly alongAway?: number | undefined;
  /** On the other side of it, going the other way. */
  readonly alongOther?: boolean | undefined;
  /** With `cut`, no more lines than these, even when there is room. */
  readonly maxLines?: number | undefined;
};
export const isVertical = ({ direction }: TextFlow): boolean =>
  direction === 'vertical-rl' || direction === 'vertical-lr';
/** All of it as usual, for one text to look as another does. */
/** What a style of a text says of it too. */
export type StyledFlow = Pick<
  TextFlow,
  | 'letterCase'
  | 'paragraphGap'
  | 'firstIndent'
  | 'weight'
  | 'underlineAs'
  | 'underlineThick'
  | 'underlineBelow'
  | 'underlineColor'
  | 'letterForms'
  | 'axes'
  | 'fontSource'
>;
export const PLAIN_FLOW: Record<keyof TextFlow, undefined> = {
  direction: undefined,
  justified: undefined,
  letterCase: undefined,
  underlineAs: undefined,
  paragraphGap: undefined,
  weight: undefined,
  firstIndent: undefined,
  evened: undefined,
  trimmed: undefined,
  underlineThick: undefined,
  underlineBelow: undefined,
  underlineColor: undefined,
  letterForms: undefined,
  axes: undefined,
  fontSource: undefined,
  long: undefined,
  maxLines: undefined,
  along: undefined,
  alongAway: undefined,
  alongOther: undefined,
};
/** How far a text stands from the line that it goes along, if nothing is said. */
export const AWAY = 4;
/** No address that anybody would write is longer. */
const LONGEST = 2000;
/** An address of a font. It has to be one that nobody on the way can read or change. */
export function soundSource(address = ''): string | undefined {
  if (address.length > LONGEST || !URL.canParse(address)) return undefined;
  const { protocol, href } = new URL(address);
  return protocol === 'https:' ? href : undefined;
}
/** The names in it that a font can have. It ends up in CSS, so nothing else may stay. */
export const soundForms = (forms = ''): string =>
  [...new Set(forms.match(/(?<![\w-])-?[A-Za-z0-9]{4}(?!\w)/gu))].join(' ');
const axesIn = (axes = ''): [name: string, value: string][] =>
  [...axes.matchAll(/(?<!\w)([A-Za-z0-9]{4})\s+(-?\d{1,5}(?:\.\d+)?)(?![\w.])/gu)].map(
    ([, name = '', value = '']) => [name, value],
  );
export const soundAxes = (axes?: string): string =>
  [...new Map(axesIn(axes))].map((axis) => axis.join(' ')).join(', ');
/** Those that grow with the text. */
export const FLOW_LENGTHS = [
  'paragraphGap',
  'firstIndent',
  'underlineThick',
  'underlineBelow',
  'alongAway',
] as const;
/** Without what is as usual, so that a text that was changed back is the same as before. */
export function soundFlow(flow: TextFlow): TextFlow {
  const { direction, justified, letterCase, underlineAs } = flow;
  const { paragraphGap = 0, long, maxLines = 0 } = flow;
  const { weight = 400, firstIndent = 0, evened, trimmed } = flow;
  const { underlineThick = 0, underlineBelow, underlineColor } = flow;
  const [letterForms, axes] = [soundForms(flow.letterForms), soundAxes(flow.axes)];
  const { along, alongAway = AWAY, alongOther } = flow;
  const lines = Math.floor(maxLines);
  const fontSource = soundSource(flow.fontSource);
  return {
    ...(direction === undefined ? {} : { direction }),
    ...(justified === true ? { justified } : {}),
    ...(letterCase === undefined ? {} : { letterCase }),
    ...(underlineAs === undefined ? {} : { underlineAs }),
    ...(paragraphGap > 0 ? { paragraphGap: Math.min(400, paragraphGap) } : {}),
    ...(weight === 400 ? {} : { weight: Math.min(1000, Math.max(1, Math.round(weight))) }),
    ...(firstIndent > 0 ? { firstIndent: Math.min(400, firstIndent) } : {}),
    ...(evened === true ? { evened } : {}),
    ...(trimmed === true ? { trimmed } : {}),
    ...(underlineThick > 0 ? { underlineThick: Math.min(100, underlineThick) } : {}),
    ...(underlineBelow === undefined
      ? {}
      : { underlineBelow: Math.min(400, Math.max(-400, underlineBelow)) }),
    ...(underlineColor === undefined ? {} : { underlineColor }),
    ...(letterForms === '' ? {} : { letterForms }),
    ...(axes === '' ? {} : { axes }),
    ...(fontSource === undefined ? {} : { fontSource }),
    ...(long === undefined ? {} : { long }),
    ...(along === undefined
      ? {}
      : {
          along: Math.min(1, Math.max(0, along)),
          ...(alongAway === AWAY ? {} : { alongAway: Math.min(1000, Math.max(-1000, alongAway)) }),
          ...(alongOther === true ? { alongOther } : {}),
        }),
    ...(long === 'cut' && lines > 0 ? { maxLines: Math.min(1000, lines) } : {}),
  };
}

/** Whether the line under the letters is another one than the font has. */
export const isOwnUnderline = (flow: TextFlow): boolean =>
  flow.underlineAs !== undefined ||
  flow.underlineThick !== undefined ||
  flow.underlineBelow !== undefined ||
  flow.underlineColor !== undefined;
export const formsRule = ({ letterForms }: TextFlow): string | undefined =>
  letterForms
    ?.split(' ')
    .map((name) => (name.startsWith('-') ? `"${name.slice(1)}" 0` : `"${name}"`))
    .join(', ');
export const axesRule = ({ axes }: TextFlow): string | undefined =>
  axes === undefined
    ? undefined
    : axesIn(axes)
        .map(([name, value]) => `"${name}" ${value}`)
        .join(', ');
/** Both of them, for one element. SVG has no attributes for them. */
export function fontStyle(flow: TextFlow): string | undefined {
  const [forms, axes] = [formsRule(flow), axesRule(flow)];
  const rules = [
    ...(forms === undefined ? [] : [`font-feature-settings: ${forms}`]),
    ...(axes === undefined ? [] : [`font-variation-settings: ${axes}`]),
  ];
  return rules.length === 0 ? undefined : rules.join('; ');
}

/** The lines at some letters, as a `text-decoration`. A line through them cannot differ from that under them. */
export const lettersLines = (
  { underline, strike }: { readonly underline: boolean; readonly strike: boolean },
  { underlineAs, underlineThick, underlineColor }: TextFlow,
  length = (pixels: number): string => `${String(pixels)}px`,
): string | undefined => {
  if (!underline) return strike ? 'line-through' : undefined;
  return [
    'underline',
    strike ? 'line-through' : undefined,
    underlineAs,
    underlineThick === undefined ? undefined : length(underlineThick),
    underlineColor,
  ]
    .filter((part) => part !== undefined)
    .join(' ');
};

/** The first letter of each word, where a word begins with a letter. An apostrophe is within a word. */
const FIRST = /(?<![\p{L}\p{N}\p{M}'’])\p{L}/gu;
/** A part of a text as it is shown. `goesOn` says that a word before it goes on in it. */
export function cased(part: string, letterCase: LetterCase | undefined, goesOn: boolean): string {
  if (letterCase === undefined) return part;
  if (letterCase === 'upper') return part.toUpperCase();
  if (letterCase === 'lower') return part.toLowerCase();
  return part.replaceAll(FIRST, (letter, at: number) =>
    goesOn && at === 0 ? letter : letter.toUpperCase(),
  );
}
export const endsInWord = (part: string | undefined): boolean =>
  part !== undefined && /[\p{L}\p{N}\p{M}'’]$/u.test(part);
