/** The empty Wardley map: how much is seen from bottom to top, and the stages from left to right. */
import type { Point } from '../canvas/geometry';
import type { Shape } from '../model';
import type { TextLine } from './lines';
import { NO_LOOK, titled, type sheetFor } from './sheet';
import { titleIn, unquoted } from './titles';
import { EVOLUTION, STAGE } from './wardleyText';

export type Sheet = ReturnType<typeof sheetFor>;
export type EmptyMap = {
  /** The title. */
  readonly shape: Shape | undefined;
  readonly evolution: TextLine | undefined;
  readonly top: number;
  readonly wide: number;
  readonly spotOf: (seen: string | undefined, far: string | undefined) => Point;
};
const STAGES = ['Genesis', 'Custom Built', 'Product', 'Commodity'];
/** Up to 1 it is a part of the axis, and above that so many of 100. */
const shareOf = (value: string | undefined): number => {
  const number = Number(value ?? 0);
  return number > 1 ? number / 100 : number;
};

export function emptyMap(sheet: Sheet, lines: readonly TextLine[]): EmptyMap {
  const { draw, rule } = sheet;
  const size = lines
    .map(({ said }) => /^size\s*\[\s*(?<wide>\d+)\s*,\s*(?<high>\d+)\s*\]$/u.exec(said)?.groups)
    .findLast((one) => one !== undefined);
  const wide = Math.min(4000, Math.max(300, Number(size?.['wide'] ?? 900)));
  const high = Math.min(4000, Math.max(200, Number(size?.['high'] ?? 600)));
  const evolution = lines.findLast(({ said }) => EVOLUTION.test(said));
  const stages = (
    evolution === undefined ? STAGES : evolution.said.replace(/^evolution\s+/u, '').split('->')
  ).map((stage, i, all) => {
    const { name = '', other, end } = STAGE.exec(stage.trim())?.groups ?? {};
    const label = [name, other ?? '']
      .filter((one) => one !== '')
      .map(unquoted)
      .join(' / ');
    return { label, end: end === undefined ? (i + 1) / all.length : Math.min(1, Number(end)) };
  });
  const isTitled = lines.find(({ said }) => /^title\s+\S/u.test(said));
  const { top, shape } = titled(
    sheet,
    isTitled === undefined ? undefined : titleIn(isTitled, [])?.label,
    wide,
  );
  const spotOf = (seen: string | undefined, far: string | undefined): Point => ({
    x: shareOf(far) * wide,
    y: top + (1 - shareOf(seen)) * high,
  });
  draw('map', 'rectangle', { x: 0, y: top, width: wide, height: high }, '', {
    look: { fill: '#fcfdff', stroke: '#94a3b8' },
  });
  stages.forEach(({ label, end }, i) => {
    const from = stages[i - 1]?.end ?? 0;
    const box = {
      x: from * wide,
      y: top + high + 2,
      width: Math.max(10, (end - from) * wide),
      height: 24,
    };
    draw(`stage ${String(i)}`, 'text', box, label, {
      look: { ...NO_LOOK, color: '#475569' },
      text: { align: 'center', valign: 'middle', size: 11 },
    });
    if (i < stages.length - 1)
      rule(
        `stage line ${String(i)}`,
        [
          { x: end * wide, y: top },
          { x: end * wide, y: top + high },
        ],
        { stroke: '#cbd5e1', dash: [4, 4] },
      );
  });
  const axis = {
    look: { ...NO_LOOK, color: '#475569' },
    text: { sideways: true, align: 'center', valign: 'middle', size: 11 },
  } as const;
  draw('seen', 'text', { x: -24, y: top, width: 22, height: high }, 'Visibility', axis);
  return { shape, evolution, top, wide, spotOf };
}
