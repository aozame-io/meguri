/** A project as its files say it is on a day: what leads from the requirements to the tests, and how far everything is. */
import { daysFrom } from './days';
import {
  isSettled,
  isTable,
  itemsIn,
  resultOf,
  taskOf,
  type TESTS,
  type Item,
  type Kind,
  type ProjectFile,
  type Result,
  type Task,
} from './items';
import { narrow } from './wide';

/** The file that makes a folder a project. */
export const PROJECT_FILE = 'プロジェクト.md';

export type Trace = {
  readonly requirement: Item;
  /** All that comes from it, also by way of something else. */
  readonly found: Readonly<Partial<Record<Kind, readonly Item[]>>>;
};
export type Counts = Readonly<Record<Result, number>> & { readonly all: number };
type Phase = {
  readonly name: string;
  readonly from: string | undefined;
  readonly to: string | undefined;
  readonly tasks: readonly Task[];
  readonly done: number;
  /** What had to be done by today. */
  readonly planned: number;
  /** What reviews found and is not settled. */
  readonly openFindings: number;
  /** The points of its checklist. */
  readonly ticked: number;
  readonly points: number;
};
export type Project = {
  readonly name: string;
  readonly day: string;
  readonly paths: ReadonlySet<string>;
  readonly items: readonly Item[];
  /** By its number. */
  readonly byId: ReadonlyMap<string, Item>;
  readonly traces: readonly Trace[];
  readonly tasks: readonly Task[];
  readonly phases: readonly Phase[];
  readonly done: number;
  readonly planned: number;
  readonly tests: Readonly<Record<(typeof TESTS)[number], Counts>>;
  readonly reviews: readonly Item[];
  readonly issues: readonly Item[];
  /** How large the program is, in thousands of lines, where the project says it. */
  readonly size: number | undefined;
};

/** The larger tasks count more: each by the days that are planned for it. */
const weightOf = ({ from, to }: Task): number =>
  from === undefined || to === undefined ? 1 : Math.max(daysFrom(from, to), 1);
const shareOf = (tasks: readonly Task[], of: (task: Task) => number): number => {
  const all = tasks.reduce((sum, task) => sum + weightOf(task), 0);
  return all === 0 ? 0 : tasks.reduce((sum, task) => sum + weightOf(task) * of(task), 0) / all;
};
/** The part of a task that had to be done by the end of a day, when as much is done on every one of its days. */
const plannedBy =
  (day: string) =>
  ({ from, to }: Task): number => {
    if (from === undefined || to === undefined || day < from) return 0;
    return day >= to ? 1 : daysFrom(from, day) / daysFrom(from, to);
  };

function countsOf(items: readonly Item[]): Counts {
  const results = items.map((item) => resultOf(item) ?? 'open');
  const of = (result: Result): number => results.filter((one) => one === result).length;
  const [ok, ng, held, open, aside] = [of('ok'), of('ng'), of('held'), of('open'), of('aside')];
  return { ok, ng, held, open, aside, all: items.length - aside };
}

/** The points under the heading of each phase that can be ticked. */
function pointsIn(files: readonly ProjectFile[]): ReadonlyMap<string, readonly boolean[]> {
  const found = new Map<string, boolean[]>();
  files
    .filter(({ path }) => path.endsWith('工程の完了判定.md'))
    .forEach(({ text }) => {
      let phase = '';
      text.split(/\r\n?|\n/u).forEach((line) => {
        phase = /^#+\s+(?<name>.*?)\s*$/u.exec(line)?.groups?.['name'] ?? phase;
        const tick = /^\s*[-*]\s+\[(?<tick>[ x])\]/iu.exec(line)?.groups?.['tick'];
        if (tick !== undefined) found.set(phase, [...(found.get(phase) ?? []), tick !== ' ']);
      });
    });
  return found;
}

const least = (days: readonly (string | undefined)[]): string | undefined =>
  days.filter((day) => day !== undefined).toSorted()[0];
const most = (days: readonly (string | undefined)[]): string | undefined =>
  days
    .filter((day) => day !== undefined)
    .toSorted()
    .at(-1);

function tracesOf(items: readonly Item[]): readonly Trace[] {
  const live = items.filter(({ isDropped }) => !isDropped);
  const next = new Map<string, Item[]>();
  live.forEach((item) => {
    item.from.forEach((id) => {
      next.set(id, [...(next.get(id) ?? []), item]);
    });
  });
  /** A test may come from a design, and that from the requirement. What leads in a circle is seen once. */
  const below = (ids: readonly string[], seen: ReadonlyMap<string, Item>): readonly Item[] => {
    const more = ids.flatMap((id) => next.get(id) ?? []).filter(({ id }) => !seen.has(id));
    if (more.length === 0) return [...seen.values()];
    return below(
      more.map(({ id }) => id),
      new Map([...seen, ...more.map((item) => [item.id, item] as const)]),
    );
  };
  return live
    .filter(({ kind }) => kind === 'REQ')
    .map((requirement) => ({
      requirement,
      found: Object.groupBy(below([requirement.id], new Map()), ({ kind }) => kind),
    }));
}

/** Reads what the files say. `day` is the one of today, as `2027-01-31`. */
export function readProject(files: readonly ProjectFile[], day: string): Project {
  const items = files.flatMap(itemsIn);
  const of = (kind: Kind): readonly Item[] =>
    items.filter((item) => item.kind === kind && !item.isDropped);
  const tasks = of('WBS').map(taskOf);
  const reviews = of('RV');
  const points = pointsIn(files);
  const planned = plannedBy(day);
  const names = [...new Set(tasks.map(({ phase }) => phase))];
  const about = files.find(({ path }) => path === PROJECT_FILE)?.text ?? '';
  const size = Number(
    /^規模[^\S\n]*:[^\S\n]*(?<size>[\d.]+)/mu.exec(narrow(about))?.groups?.['size'],
  );
  return {
    name: /^#[^\S\n]+(?<name>.*?)[^\S\n]*$/mu.exec(about)?.groups?.['name'] ?? '',
    day,
    paths: new Set(files.map(({ path }) => path)),
    items,
    // The first one with a number has it; the others are found as doubles
    byId: new Map(items.toReversed().map((item) => [item.id, item])),
    traces: tracesOf(items),
    tasks,
    phases: names.map((name) => {
      const those = tasks.filter(({ phase }) => phase === name);
      const all = points.get(name) ?? [];
      return {
        name,
        from: least(those.map(({ from }) => from)),
        to: most(those.map(({ to }) => to)),
        tasks: those,
        done: shareOf(those, ({ done }) => done),
        planned: shareOf(those, planned),
        openFindings: reviews.filter((one) => one.row?.at('工程') === name && !isSettled(one))
          .length,
        ticked: all.filter(Boolean).length,
        points: all.length,
      };
    }),
    done: shareOf(tasks, ({ done }) => done),
    planned: shareOf(tasks, planned),
    tests: {
      UT: countsOf(of('UT')),
      IT: countsOf(of('IT')),
      ST: countsOf(of('ST')),
      AT: countsOf(of('AT')),
    },
    reviews,
    issues: of('IS'),
    size: size > 0 ? size : undefined,
  };
}

/** What is a table or a text of a project. Others, such as drawings, only count by their name. */
export const isRead = (path: string): boolean => isTable(path) || /\.mdx?$/iu.test(path);
