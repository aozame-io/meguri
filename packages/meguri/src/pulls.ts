/** What the buttons do that show handles on the drawing, for gradients and for the widths of a line. */
import type { Commands } from '@meguri-dev/core';

/** The button that shows where a gradient goes, for one thing alone. */
export function pullOf(commands: Commands, of: 'fill' | 'line', { length }: readonly string[]) {
  if (length !== 1) return undefined;
  const now = commands.blended();
  const pulled = now?.of === of ? now.index : undefined;
  return {
    pulled,
    onPull: (paint: number): void => {
      if (pulled === paint) commands.endBlending();
      else commands.blend({ of, paint });
    },
  };
}

/** The button that shows the widths on the drawing, for one line alone. */
export function widthPull(commands: Commands, { length }: readonly string[]) {
  if (length !== 1) return undefined;
  const isOn = commands.blended()?.of === 'widths';
  return {
    isOn,
    onPull: (): void => {
      if (isOn) commands.endBlending();
      else commands.blend({ of: 'widths' });
    },
  };
}
