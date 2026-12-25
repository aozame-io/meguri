/** How wide the texts are. The window has the fonts, and says once for each of them how far every letter goes. */

/** A font as the window looks for it. */
export type Face = {
  /** Those that are tried one after the other. */
  readonly families: readonly string[];
  readonly bold: boolean;
  readonly italic: boolean;
};
/** How far each letter goes, in parts of the size: from a letter on, one after the other. */
export type Widths = {
  /** A letter that no font has. */
  readonly missing: number;
  readonly runs: readonly (readonly [first: number, widths: readonly number[]])[];
};

const FONT = /^(?<italic>italic )?(?<bold>bold )?(?<size>[\d.]+)px (?<families>.+)$/u;

/** Gives what measures a text in a font that is written as in CSS. */
export function createLetters(
  widthsOf: (face: Face) => Widths,
): (text: string, font: string) => number {
  const known = new Map<string, (letter: number) => number>();
  const widthsFor = (face: Face): ((letter: number) => number) => {
    const { missing, runs } = widthsOf(face);
    const last = runs.reduce((most, [first, widths]) => Math.max(most, first + widths.length), 0);
    const all = new Float32Array(last).fill(missing);
    for (const [first, widths] of runs) all.set(widths, first);
    return (letter) => all[letter] ?? missing;
  };
  return (text, font) => {
    const { italic, bold, size, families } = FONT.exec(font)?.groups ?? {};
    const name = `${italic ?? ''}${bold ?? ''}${families ?? ''}`;
    let widthOf = known.get(name);
    if (widthOf === undefined) {
      widthOf = widthsFor({
        families: (families ?? '').split(',').map((one) => one.trim().replaceAll(/["']/gu, '')),
        bold: bold !== undefined,
        italic: italic !== undefined,
      });
      known.set(name, widthOf);
    }
    let width = 0;
    for (const letter of text) width += widthOf(letter.codePointAt(0) ?? 0);
    return width * Number(size ?? 0);
  };
}
