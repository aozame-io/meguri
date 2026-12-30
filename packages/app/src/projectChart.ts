/** Where the bars of the tasks stand in the picture of a Gantt chart. */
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

export function barsOf(
  { pages }: Diagram,
  picture: string,
  tasks: readonly Task[],
): readonly Bar[] {
  const shapes = (pages[0]?.things ?? []).flatMap((thing) =>
    thing.kind === 'shape' ? [thing] : [],
  );
  const { x = 0, y = 0 } = shapes.find(({ told }) => told?.text !== undefined)?.box ?? {};
  const [left = 0, top = 0] = (/viewBox="(?<box>[^"]*)"/u.exec(picture)?.groups?.['box'] ?? '')
    .split(' ')
    .map(Number);
  const ticks = shapes.flatMap(({ told, box }) => {
    const { from, to } = /^tick (?<from>\d+) (?<to>\d+)$/u.exec(told?.key ?? '')?.groups ?? {};
    return from === undefined || to === undefined
      ? []
      : [{ days: (Number(to) - Number(from)) / DAY, box }];
  });
  const days = ticks.reduce((sum, tick) => sum + tick.days, 0);
  if (days <= 0) return [];
  const day = ticks.reduce((sum, { box }) => sum + box.width, 0) / days;
  return shapes.flatMap(({ told, box }) => {
    const id = /^task (?<id>\S+)$/u.exec(told?.key ?? '')?.groups?.['id'];
    const [task, other] = tasks.filter(({ item }) => item.id === id);
    // Which one of two with the same number is meant cannot be told
    if (task === undefined || other !== undefined) return [];
    const { width, height } = box;
    return [{ task, x: x + box.x - left, y: y + box.y - top, width, height, day }];
  });
}
