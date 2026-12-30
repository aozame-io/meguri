import type { Swap } from '../written/sqlScript';
/** The third part of a table of Drizzle, `(t) => [index().on(t.name)]`, as the drawing has it now. */
import type { WantedReference } from '../written/sqlWanted';
import type { Context, Place } from './context';
import { fieldOf } from './mendColumn';
import { resultOf, settingsOf, stepsOf, type Node } from './nodes';
import type { TablePlan } from './plan';
import { extrasIn } from './read';
import { actionOf, naming, quoted } from './spelling';
import { listOf, newUnit, textOfList, withUnits, indentAt } from './units';

const fieldsOf = (place: Place, owner: string, names: readonly string[]): string =>
  names.map((name) => fieldOf(owner, place.keys.get(name) ?? '')).join(', ');

function foreignKey(context: Context, place: Place, one: WantedReference): string {
  const to = context.byName.get(one.to) ?? place;
  const owner = to === place ? place.self : to.read.key;
  const actions = [
    ['onDelete', actionOf(one.onDelete)] as const,
    ['onUpdate', actionOf(one.onUpdate)] as const,
  ].map(([name, action]) => (action === undefined ? '' : `.${name}(${context.styled(action)})`));
  return `${context.speech.take('foreignKey')}({ columns: [${fieldsOf(place, place.self, one.columns)}], foreignColumns: [${fieldsOf(to, owner, one.targets)}] })${actions.join('')}`;
}
/** One that is there already, with other columns or other actions. */
function mendedExtra(
  context: Context,
  place: Place,
  node: Node,
  fate: WantedReference | 'main',
): string {
  const { text } = context.file;
  const steps = stepsOf(node);
  const first = steps.find(({ args }) => args !== undefined);
  if (first === undefined) return text.slice(node.start, node.end);
  if (fate === 'main') {
    const listed = settingsOf(first.args?.[0]).get('columns');
    const [from, to] = [first.args?.[0], first.args?.at(-1)];
    const fields = fieldsOf(place, place.self, place.want.main);
    const [start, end] = [(listed ?? from)?.start ?? 0, (listed ?? to)?.end ?? 0];
    const said = listed === undefined ? fields : `[${fields}]`;
    return text.slice(node.start, start) + said + text.slice(end, node.end);
  }
  const kept = steps.flatMap((step, i) =>
    step.name === 'onDelete' || step.name === 'onUpdate'
      ? []
      : [text.slice(steps[i - 1]?.end ?? step.start, step.end)],
  );
  const actions = [
    ['onDelete', actionOf(fate.onDelete)] as const,
    ['onUpdate', actionOf(fate.onUpdate)] as const,
  ].map(([name, action]) => (action === undefined ? '' : `.${name}(${context.styled(action)})`));
  return kept.join('') + actions.join('');
}

/** What the extras have to say that they do not yet, each with a name for it. */
function missing(context: Context, place: Place, plan: TablePlan): (readonly [string, string])[] {
  const { speech, dialect, styled, file } = context;
  const { want, self } = place;
  const { main, isMainBelow, unique, indexes, references } = plan;
  const free = naming(Array.from(file.text.matchAll(/[\w$]+/gu), ([word]) => word));
  const isLong = (name: string): boolean =>
    dialect === 'mysql' &&
    want.columns.some(
      (one) => one.name === name && /^(?:tiny|medium|long)?(?:text|blob)/iu.test(one.type),
    );
  /** MySQL takes only the beginning of a long text into an index. */
  const indexed = (name: string): string => {
    const field = fieldsOf(place, self, [name]);
    if (!isLong(name)) return field;
    speech.ofRoot.add('sql');
    return `sql\`\${${field}}(255)\``;
  };
  const several = references.filter(({ columns }) => columns.length > 1);
  return [
    ...(main === undefined || main.length < 2 || isMainBelow
      ? []
      : [
          [
            'pk',
            `${speech.take('primaryKey')}({ columns: [${fieldsOf(place, self, main)}] })`,
          ] as const,
        ]),
    ...unique
      .filter((one) => one.length > 1)
      .map(
        (one) =>
          ['unique', `${speech.take('unique')}().on(${fieldsOf(place, self, one)})`] as const,
      ),
    ...several.map((one) => ['fk', foreignKey(context, place, one)] as const),
    ...indexes.map((one) => {
      const words = [want.name, ...one].join('_').replaceAll(/[^\p{L}\p{N}_]+/gu, '_');
      const name = free(`${words.slice(0, 50)}_idx`);
      const said = `${speech.take('index')}(${styled(quoted(name))}).on(${one.map(indexed).join(', ')})`;
      return ['index', said] as const;
    }),
  ];
}

export function mendedExtras(context: Context, place: Place, plan: TablePlan): Swap[] {
  const { text } = context.file;
  const { read, self } = place;
  const { extras, plan: made } = read;
  const nodes = extrasIn(extras);
  const more = missing(context, place, plan);
  if (extras?.kind !== 'list' && extras?.kind !== 'record') {
    const last = made.step.args?.[1];
    if (more.length === 0 || last === undefined || made.extra !== undefined) return [];
    const indent = indentAt(text, made.step.start);
    const lines = more.map(([, said]) => `${indent}  ${said},\n`).join('');
    // Behind the brackets of a function as well
    const end = made.step.end - (text[made.step.end - 1] === '!' ? 1 : 0) - 1;
    const isEnded = /,\s*$/u.exec(text.slice(last.end, end));
    const at = isEnded === null ? end : last.end + isEnded.index;
    return [{ start: at, end, text: `, (${self}) => [\n${lines}${indent}]` }];
  }
  const entries = extras.kind === 'record' ? extras.entries : nodes;
  const list = listOf(text, extras, entries);
  const units = list.units.flatMap((unit, i) => {
    const node = nodes[i];
    const entry = entries[i];
    const fate = node && plan.extras.get(node);
    if (node === undefined || entry === undefined || fate === undefined || fate === 'stays')
      return [unit];
    if (fate === 'goes') return [];
    const front = text.slice(entry.start, node.start);
    const back = text.slice(node.end, entry.end);
    return [{ ...unit, raw: front + mendedExtra(context, place, node, fate) + back }];
  });
  const free = naming(extras.kind === 'record' ? extras.entries.map(({ key }) => key) : []);
  const added = more.map(([word, said]) =>
    newUnit(list, extras.kind === 'record' ? `${free(word)}: ${said}` : said),
  );
  if (
    units.length === list.units.length &&
    added.length === 0 &&
    units.every((one, i) => one === list.units[i])
  )
    return [];
  const swaps = [
    {
      start: extras.start,
      end: extras.end,
      text: textOfList(withUnits(list, [...units, ...added]), extras.kind === 'list' ? '[]' : '{}'),
    },
  ];
  // `() => [check(…)]` has no name for the table yet
  const isNameless = made.extra?.kind === 'function' && read.self === undefined && added.length > 0;
  const open = made.extra?.start ?? 0;
  return isNameless && resultOf(made.extra) === extras && text.startsWith('()', open)
    ? [...swaps, { start: open, end: open + 2, text: `(${self})` }]
    : swaps;
}
