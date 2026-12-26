/** What a text does beyond how its letters look. All of it is left out where a text is as usual. */
export const LETTER_CASES = ['upper', 'lower', 'title'] as const;
export type LetterCase = (typeof LETTER_CASES)[number];
export const LONG_TEXTS = ['shrink', 'cut'] as const;
export type TextFlow = {
  /** Its lines reach from one edge to the other, but for the last of each paragraph. */
  readonly justified?: boolean | undefined;
  /** How the letters are shown; they stay as they were typed. */
  readonly letterCase?: LetterCase | undefined;
  /** More room between the paragraphs, in pixels. */
  readonly paragraphGap?: number | undefined;
  /** What happens to a text that its shape has no room for: smaller letters, or “…” at its end. Else it stands over. */
  readonly long?: (typeof LONG_TEXTS)[number] | undefined;
  /** With `cut`, no more lines than these, even when there is room. */
  readonly maxLines?: number | undefined;
};
/** All of it as usual, for one text to look as another does. */
export const PLAIN_FLOW: Record<keyof TextFlow, undefined> = {
  justified: undefined,
  letterCase: undefined,
  paragraphGap: undefined,
  long: undefined,
  maxLines: undefined,
};
/** Without what is as usual, so that a text that was changed back is the same as before. */
export function soundFlow(flow: TextFlow): TextFlow {
  const { justified, letterCase, paragraphGap = 0, long, maxLines = 0 } = flow;
  const lines = Math.floor(maxLines);
  return {
    ...(justified === true ? { justified } : {}),
    ...(letterCase === undefined ? {} : { letterCase }),
    ...(paragraphGap > 0 ? { paragraphGap: Math.min(400, paragraphGap) } : {}),
    ...(long === undefined ? {} : { long }),
    ...(long === 'cut' && lines > 0 ? { maxLines: Math.min(1000, lines) } : {}),
  };
}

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
