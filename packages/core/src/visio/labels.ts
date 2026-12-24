/** Where the text of a shape stands. */
import type { Point } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { Shape } from '../model';
import { INCH } from './look';
import type { Sheet } from './sheet';
import type { Written } from './text';

/** The text goes where its own box is, which can be beside the shape: the space around it says so. */
export function labeled(
  shape: Shape,
  written: Written | undefined,
  sheet: Sheet,
  scale: number,
): Shape {
  if (written === undefined) return shape;
  const [wide, high] = [
    sheet.number('TxtWidth', sheet.number('Width')),
    sheet.number('TxtHeight', sheet.number('Height')),
  ];
  const angle = sheet.number('TxtAngle');
  const quarter = Math.round(angle / (Math.PI / 2));
  const isSideways = Math.abs(quarter) % 2 === 1 || sheet.number('TextDirection') === 1;
  const pin: Point = {
    x: sheet.number('TxtPinX', sheet.number('Width') / 2),
    y: sheet.number('TxtPinY', sheet.number('Height') / 2),
  };
  const own: Point = {
    x: wide / 2 - sheet.number('TxtLocPinX', wide / 2),
    y: high / 2 - sheet.number('TxtLocPinY', high / 2),
  };
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const x = (pin.x + own.x * cos - own.y * sin) * scale;
  const y = shape.box.height - (pin.y + own.x * sin + own.y * cos) * scale;
  const [across, down] = (quarter % 2 === 0 ? [wide, high] : [high, wide]).map(
    (side) => (side * scale) / 2,
  );
  const space = (name: string): number => sheet.number(name) * INCH;
  const [left, top] = [x - (across ?? 0), y - (down ?? 0)];
  const right = shape.box.width - (x + (across ?? 0));
  const bottom = shape.box.height - (y + (down ?? 0));
  // On its side, the text begins at the bottom of the shape and goes up
  const [l, t, r, b] = isSideways ? [bottom, left, top, right] : [left, top, right, bottom];
  return {
    ...shape,
    text: written.text,
    textLook: {
      ...shape.textLook,
      ...written.look,
      wraps: true,
      sideways: isSideways,
      inset: {
        left: tidy(l + space('LeftMargin')),
        top: tidy(t + space('TopMargin')),
        right: tidy(r + space('RightMargin')),
        bottom: tidy(b + space('BottomMargin')),
      },
    },
  };
}
