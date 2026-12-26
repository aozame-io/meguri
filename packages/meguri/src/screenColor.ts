/** A color from anywhere on the screen, where the browser can take one: at first only those made from Chromium. */
type EyeDropper = { open: () => Promise<{ sRGBHex: string }> };

/** The types of the browser do not know it yet. */
const dropper = (): (new () => EyeDropper) | undefined => {
  const all: typeof globalThis & { EyeDropper?: new () => EyeDropper } = globalThis;
  return all.EyeDropper;
};
const HEX = /^#[\da-f]{6}$/iu;
/** As `#rrggbb`: some browsers say `rgb(…)`. */
function hexOf(color: string): string | undefined {
  if (HEX.test(color)) return color.toLowerCase();
  const parts = /^rgba?\((?<red>\d+),\s*(?<green>\d+),\s*(?<blue>\d+)/u.exec(color)?.groups;
  if (parts === undefined) return undefined;
  const two = (name: string): string => Number(parts[name]).toString(16).padStart(2, '0');
  return `#${two('red')}${two('green')}${two('blue')}`;
}

export const canPickColor = (): boolean => dropper() !== undefined;
/** Waits for a click somewhere. Nothing when somebody changes their mind. */
export async function pickColor(): Promise<string | undefined> {
  const Dropper = dropper();
  if (Dropper === undefined) return undefined;
  try {
    const { sRGBHex } = await new Dropper().open();
    return hexOf(sRGBHex);
  } catch {
    return undefined;
  }
}
