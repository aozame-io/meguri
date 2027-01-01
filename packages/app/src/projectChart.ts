/** Where the bars of a Gantt chart, and the boxes of a tree, stand in their pictures. */
import type { Task } from '@meguri-dev/project';
import type { Diagram } from 'meguri/preact';

export type Bar = {
  readonly task: Task;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** How many pixels a day has. */
  readonly day: number;
};
export type Chart = { readonly picture: string; readonly bars: readonly Bar[] };

const DAY = 86_400_000;

export type Spot = {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};
/** Where each shape that was made from a text is in the picture, by the name it has in the text. */
export function spotsOf({ pages }: Diagram, picture: string): readonly Spot[] {
  const shapes = (pages[0]?.things ?? []).flatMap((thing) =>
    thing.kind === 'shape' ? [thing] : [],
  );
  const { x = 0, y = 0 } = shapes.find(({ told }) => told?.text !== undefined)?.box ?? {};
  const [left = 0, top = 0] = (/viewBox="(?<box>[^"]*)"/u.exec(picture)?.groups?.['box'] ?? '')
    .split(' ')
    .map(Number);
  return shapes.flatMap(({ told, box }) => {
    const { width, height } = box;
    return told?.key === undefined
      ? []
      : [{ key: told.key, x: x + box.x - left, y: y + box.y - top, width, height }];
  });
}

export function barsOf(diagram: Diagram, picture: string, tasks: readonly Task[]): readonly Bar[] {
  const spots = spotsOf(diagram, picture);
  const ticks = spots.flatMap(({ key, width }) => {
    const { from, to } = /^tick (?<from>\d+) (?<to>\d+)$/u.exec(key)?.groups ?? {};
    return from === undefined || to === undefined
      ? []
      : [{ days: (Number(to) - Number(from)) / DAY, width }];
  });
  const days = ticks.reduce((sum, tick) => sum + tick.days, 0);
  if (days <= 0) return [];
  const day = ticks.reduce((sum, { width }) => sum + width, 0) / days;
  return spots.flatMap(({ key, x, y, width, height }) => {
    const id = /^task (?<id>\S+)$/u.exec(key)?.groups?.['id'];
    const [task, other] = tasks.filter(({ item }) => item.id === id);
    // Which one of two with the same number is meant cannot be told
    if (task === undefined || other !== undefined) return [];
    return [{ task, x, y, width, height, day }];
  });
}
