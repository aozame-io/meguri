/** What a component says about its diagram. */
import { entryIn, isEntry } from './json';

export const PHONE = { width: 390, height: 720 };

/** `parameters.flow`: `{ disable: true }`, or the window of the screens (`{ screen: { width, height } }`). */
export type Settings = {
  readonly isOff: boolean;
  readonly width: number;
  /** Left out, as high as the stories need. */
  readonly height: number | undefined;
};
const pixels = (value: unknown): number | undefined =>
  typeof value === 'number' && value > 0 ? value : undefined;
export function settingsOf(parameter: unknown): Settings {
  const given = isEntry(parameter) ? parameter : {};
  const { width, height } = entryIn(given, 'screen');
  return {
    isOff: given['disable'] === true,
    width: pixels(width) ?? PHONE.width,
    height: pixels(height),
  };
}
