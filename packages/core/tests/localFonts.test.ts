/** The fonts of the computer, as the browser tells them. */
import { afterEach, expect, test } from 'bun:test';

import { askFonts, canAskFonts, hasLocalFont, localFontFiles, localFonts } from '../src/localFonts';

/** The first bytes of a TrueType file: more of it is not looked at. */
const TTF = new Blob([new Uint8Array([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])], { type: 'font/ttf' });
/** As the browser has it: its file is read by a method that needs what it is a part of. */
class Face {
  readonly #file: unknown;
  readonly family: string;
  readonly style: string;
  constructor(family: string, style: string, file: unknown = TTF) {
    [this.family, this.style, this.#file] = [family, style, file];
  }
  blob(): Promise<unknown> {
    return Promise.resolve(this.#file);
  }
}
const telling = (answer: () => Promise<unknown>): void => {
  Object.assign(globalThis, { queryLocalFonts: answer });
};
afterEach(() => {
  Reflect.deleteProperty(globalThis, 'queryLocalFonts');
});

test('are not there where the browser does not tell them, or tells something else', async () => {
  expect(canAskFonts()).toBe(false);
  expect(await askFonts()).toBe(false);
  telling(() => Promise.reject(new Error('the reader said no')));
  expect(await askFonts()).toBe(false);
  telling(() => Promise.resolve([]));
  expect(await askFonts()).toBe(false);
  telling(() => Promise.resolve([{ family: 3 }]));
  expect(await askFonts()).toBe(false);
  // It can be asked again
  expect(canAskFonts()).toBe(true);
  expect(localFonts()).toEqual([]);
});

test('are asked for once, and a drawing gets the usual looks of one', async () => {
  telling(() =>
    Promise.resolve([
      new Face('Noto', 'Regular'),
      new Face('Noto', 'Bold'),
      new Face('Noto', 'Condensed Light'),
      new Face('Arial', 'Regular'),
      new Face('Odd', 'Wide'),
      new Face('Odd', 'Narrow'),
      new Face('Broken', 'Regular', 'no file'),
    ]),
  );
  expect(await askFonts()).toBe(true);
  expect(canAskFonts()).toBe(false);
  expect(localFonts()).toEqual(['Arial', 'Broken', 'Noto', 'Odd']);
  expect(hasLocalFont('Noto')).toBe(true);
  expect(hasLocalFont('noto sans')).toBe(false);
  expect(await localFontFiles('Noto')).toHaveLength(2);
  // Without a usual look there is at least one
  expect(await localFontFiles('Odd')).toHaveLength(1);
  expect(await localFontFiles('Broken')).toEqual([]);
  expect(await localFontFiles('None')).toEqual([]);
});
