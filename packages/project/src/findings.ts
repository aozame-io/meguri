/** What is missing or does not fit in a project. */
import { dayIn } from './days';
import { isSettled, resultOf, TESTS, type Item, type Kind } from './items';
import type { Project } from './project';

export type FindingKind =
  | 'double'
  | 'unknown'
  | 'dropped'
  | 'noDesign'
  | 'noTest'
  | 'noSource'
  | 'noIssue'
  | 'noDocument'
  | 'badDay'
  | 'badResult'
  | 'lateTask'
  | 'lateStart'
  | 'lateIssue';
export type ProjectFinding = {
  readonly kind: FindingKind;
  readonly item: Item;
  /** What it is about: other numbers, a day, or what somebody wrote. */
  readonly about: string;
};

const isTest = (kind: Kind): boolean => TESTS.some((test) => test === kind);
/** What a design is tried by: the basic one when its parts are put together, the detailed one by itself. */
const TRIED_BY: Partial<Record<Kind, Kind>> = { BD: 'IT', DD: 'UT' };
const DAYS = ['予定開始', '予定終了', '実績開始', '実績終了', '期限', '実施日', '日付'];

const find = (
  kind: FindingKind,
  from: readonly Item[],
  about: (item: Item) => string | undefined,
): readonly ProjectFinding[] =>
  from.flatMap((item) => {
    const said = about(item);
    return said === undefined ? [] : [{ kind, item, about: said }];
  });
/** One at an address is not looked for. A folder is there when a file is in it. */
function isThere(document: string, paths: ReadonlySet<string>): boolean {
  if (/^https?:/iu.test(document)) return true;
  const path = document.normalize('NFC').replaceAll('\\', '/').replace(/^\.\//u, '');
  return (
    paths.has(path) || [...paths].some((one) => one.startsWith(`${path.replace(/\/$/u, '')}/`))
  );
}
const whether = (is: boolean): string | undefined => (is ? '' : undefined);
const listed = (ids: readonly string[]): string | undefined =>
  ids.length === 0 ? undefined : ids.join(', ');

/**
 * A step that nobody has begun is no gap: as long as there is no design at all, no requirement is said to lack one.
 * `waitingFor` names those steps.
 */
export function findingsOf(project: Project): readonly ProjectFinding[] {
  const { items, byId, traces, tasks, issues, day, paths } = project;
  const live = items.filter(({ isDropped }) => !isDropped);
  const has = (...kinds: readonly Kind[]): boolean => live.some(({ kind }) => kinds.includes(kind));
  const named = new Set(live.flatMap(({ kind, from }) => from.map((id) => `${kind} ${id}`)));
  const requirements = traces.map(({ requirement }) => requirement);
  const below = new Map(traces.map(({ requirement, found }) => [requirement.id, found]));
  const byTask = new Map(tasks.map((task) => [task.item, task]));
  const work = tasks.map(({ item }) => item);
  return [
    ...find('double', items, (item) => {
      const first = byId.get(item.id);
      return first === item ? undefined : `${first?.path ?? ''}:${String(first?.line ?? 0)}`;
    }),
    ...find('unknown', live, ({ from }) => listed(from.filter((id) => !byId.has(id)))),
    ...find('dropped', live, ({ kind, from }) =>
      kind === 'IS' || kind === 'RV'
        ? undefined
        : listed(from.filter((id) => byId.get(id)?.isDropped === true)),
    ),
    ...(has('BD')
      ? find('noDesign', requirements, ({ id }) => whether(below.get(id)?.BD === undefined))
      : []),
    ...(has('ST', 'AT')
      ? find('noTest', requirements, ({ id }) => {
          const found = below.get(id);
          return whether(found?.ST === undefined && found?.AT === undefined);
        })
      : []),
    ...find('noTest', live, ({ id, kind }) => {
      const test = TRIED_BY[kind];
      return whether(test !== undefined && has(test) && !named.has(`${test} ${id}`));
    }),
    ...find('noSource', live, ({ kind, from }) =>
      whether((kind === 'BD' || kind === 'DD' || isTest(kind)) && from.length === 0),
    ),
    ...find('badResult', live, (item) =>
      isTest(item.kind) && resultOf(item) === undefined ? item.row?.at('結果') : undefined,
    ),
    ...find('noIssue', live, (item) =>
      whether(isTest(item.kind) && resultOf(item) === 'ng' && !named.has(`IS ${item.id}`)),
    ),
    ...find('badDay', live, ({ row }) =>
      listed(
        DAYS.map((name) => row?.at(name) ?? '').filter(
          (said) => said !== '' && dayIn(said) === undefined,
        ),
      ),
    ),
    ...find('lateTask', work, (item) => {
      const { to, done = 1 } = byTask.get(item) ?? {};
      return to !== undefined && to < day && done < 1 ? to : undefined;
    }),
    ...find('lateStart', work, (item) => {
      const { from, to, began, done = 1 } = byTask.get(item) ?? {};
      const isLate = from !== undefined && from < day && (to === undefined || to >= day);
      return isLate && began === undefined && done === 0 ? from : undefined;
    }),
    ...find('lateIssue', issues, (item) => {
      const until = dayIn(item.row?.at('期限') ?? '');
      return until !== undefined && until < day && !isSettled(item) ? until : undefined;
    }),
    ...find('noDocument', work, (item) => {
      const { document = '', done = 0 } = byTask.get(item) ?? {};
      return document !== '' && done === 1 && !isThere(document, paths) ? document : undefined;
    }),
  ];
}

/** The steps from the requirements to the tests of which there is nothing yet. */
export const waitingFor = ({ items }: Project): readonly Kind[] =>
  (['REQ', 'BD', 'DD', ...TESTS] as const).filter(
    (kind) => !items.some((item) => item.kind === kind && !item.isDropped),
  );
