/** What a text does beyond how its letters look. All of it is left out where a text is as usual. */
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
  /** What happens to a text that its shape has no room for: smaller letters, or “…” at its end. Else it stands over. */
  readonly long?: (typeof LONG_TEXTS)[number] | undefined;
  /** With `cut`, no more lines than these, even when there is room. */
  readonly maxLines?: number | undefined;
};
export const isVertical = ({ direction }: TextFlow): boolean =>
  direction === 'vertical-rl' || direction === 'vertical-lr';
/** All of it as usual, for one text to look as another does. */
export const PLAIN_FLOW: Record<keyof TextFlow, undefined> = {
  direction: undefined,
  justified: undefined,
  letterCase: undefined,
  underlineAs: undefined,
  paragraphGap: undefined,
  long: undefined,
  maxLines: undefined,
};
/** Without what is as usual, so that a text that was changed back is the same as before. */
export function soundFlow(flow: TextFlow): TextFlow {
  const {
    direction,
    justified,
    letterCase,
    underlineAs,
    paragraphGap = 0,
    long,
    maxLines = 0,
  } = flow;
  const lines = Math.floor(maxLines);
  return {
    ...(direction === undefined ? {} : { direction }),
    ...(justified === true ? { justified } : {}),
    ...(letterCase === undefined ? {} : { letterCase }),
    ...(underlineAs === undefined ? {} : { underlineAs }),
    ...(paragraphGap > 0 ? { paragraphGap: Math.min(400, paragraphGap) } : {}),
    ...(long === undefined ? {} : { long }),
    ...(long === 'cut' && lines > 0 ? { maxLines: Math.min(1000, lines) } : {}),
  };
}

/** The lines at some letters, as a `text-decoration`. */
export const lettersLines = (
  { underline, strike }: { readonly underline: boolean; readonly strike: boolean },
  { underlineAs }: TextFlow,
): string | undefined => {
  if (!underline) return strike ? 'line-through' : undefined;
  const kind = underlineAs === undefined ? '' : ` ${underlineAs}`;
  return `underline${strike ? ' line-through' : ''}${kind}`;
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
