/** What a flow has to have before it can run. */
import type { StepData, Workflow, WorkflowRules } from 'meguri/preact';

import { isOver, knownIn, numbersIn, setBy, STEPS, writes, type Asked } from './flow';
import { askedOf, type Table } from './tables';
import { marksOf, WAIT } from './waits';
import { NO, say, YES } from './words';

/** The columns that have to be filled in, and that no field has the name of. */
const leftOut = (table: Table, asked: readonly Asked[], sets: ReadonlySet<string>): string[] =>
  askedOf(table)
    .filter(({ id, isRequired, first }) => isRequired && first === '' && !sets.has(id))
    .map(({ title }) => title)
    .filter((title) => !asked.some((field) => field.title.trim() === title.trim()));

/** The steps from which the way leads back to themselves, without a button in between. */
function loopsIn({ steps, lines: all }: Workflow): string[] {
  const waits = new Set(steps.filter(({ kind }) => kind === WAIT).map(({ id }) => id));
  const lines = all.filter(({ from = '' }) => !waits.has(from));
  const after = (id: string): string[] =>
    lines.flatMap(({ from, to }) => (from === id && to !== undefined ? [to] : []));
  const reached = (ids: readonly string[], known: ReadonlySet<string>): ReadonlySet<string> => {
    const next = ids.flatMap(after).filter((id) => !known.has(id));
    return next.length === 0 ? known : reached(next, new Set([...known, ...next]));
  };
  return steps.map(({ id }) => id).filter((id) => reached([id], new Set()).has(id));
}

const marksKey = (data: StepData): string =>
  JSON.stringify(marksOf(data).toSorted(([a], [b]) => a.localeCompare(b)));
/** `asked` are the fields of the boards that begin it: without any, nobody can say yet what they are. */
export const rulesOfFlow = (asked: readonly Asked[], tables: readonly Table[]): WorkflowRules => ({
  steps: STEPS,
  joins: (from, to) => from.kind !== 'end' && to.kind !== 'request',
  check(workflow) {
    const { steps, lines } = workflow;
    const [loop] = loopsIn(workflow);
    const known = knownIn(workflow, asked, tables);
    return [
      ...STEPS.filter(({ name }) => name === 'request' || name === 'end')
        .filter(({ name }) => !steps.some(({ kind }) => kind === name))
        .map(({ title }) => ({
          text: say(`The flow has no “${title}”.`, `「${title}」の手順がありません。`),
        })),
      ...steps
        .filter(({ kind }, i) => kind === 'request' && steps.findIndex((s) => s.kind === kind) < i)
        .map(({ id }) => ({
          on: id,
          text: say('The flow begins at one place only.', '始まりは 1 つだけにしてください。'),
        })),
      ...(loop === undefined
        ? []
        : [
            {
              on: loop,
              text: say(
                'This leads back to itself, and would never end.',
                'ここへ戻る線があります。このままだと終わらないので、線を消してください。',
              ),
            },
          ]),
      ...steps.flatMap((step) => {
        const { id, kind, data } = step;
        const next = lines.filter(({ from, to }) => from === id && to !== undefined);
        const told = (is: boolean, text: string): { on: string; text: string }[] =>
          is ? [{ on: id, text }] : [];
        const isCondition = kind === 'condition';
        const table = tables.find((one) => one.id === data['table']);
        const missing =
          table === undefined || asked.length === 0 || kind !== 'save'
            ? []
            : leftOut(table, asked, setBy(workflow, step));
        const { field = '' } = data;
        const choices = isOver(data) ? numbersIn(known) : known.map(({ title }) => title);
        const answers = new Set(next.map(({ text }) => text));
        return [
          told(
            kind !== 'end' && next.length === 0,
            say('Nothing comes after this step.', 'この手順の次がありません。'),
          ),
          told(
            kind !== 'request' && kind !== WAIT && !isCondition && next.length > 1,
            say('Only one step can come next.', '次の手順は 1 つだけにしてください。'),
          ),
          told(
            (kind === WAIT || (kind === 'request' && next.length > 1)) &&
              (answers.has('') || answers.size < next.length),
            say(
              'Say on each line which button leads there. Each needs another name.',
              'ここから出る線に、どのボタンで進むかを書いてください。同じ名前は 1 つだけです。',
            ),
          ),
          told(
            kind === WAIT && table !== undefined && marksOf(data).length === 0,
            say(
              'Write something in a column here, such as a state: by that it is known what waits.',
              '「状態」などの項目に、決まった値を書いてください。その値で、ここで待っているデータを見分けます。',
            ),
          ),
          told(
            kind === WAIT &&
              steps.some(
                (one) =>
                  one.id !== id &&
                  one.kind === WAIT &&
                  one.data['table'] === data['table'] &&
                  marksKey(one.data) === marksKey(data),
              ),
            say(
              'Another step waits with the same values. Nobody could tell which it is.',
              '同じ値を書いて待つ手順が、ほかにもあります。見分けられるように、違う値にしてください。',
            ),
          ),
          told(
            isCondition && (field === '' || (known.length > 0 && !choices.includes(field))),
            isOver(data)
              ? say(
                  'Choose a number that is on the board.',
                  'ボードにある、数の項目を選んでください。',
                )
              : say('Choose what this goes by.', '条件に使う項目を選んでください。'),
          ),
          told(
            writes({ kind }) && table === undefined,
            say('Choose the table to write in.', '書き込むテーブルを選んでください。'),
          ),
          told(
            missing.length > 0,
            say(
              `The board has no field for: ${missing.join(', ')}`,
              `保存先の「${missing.join('」「')}」に入れる項目が、ボードにありません。`,
            ),
          ),
          told(
            isCondition && !(next.length === 2 && answers.has(YES) && answers.has(NO)),
            say(
              'This needs a line with Yes and one with No.',
              '「はい」の線と「いいえ」の線が 1 本ずつ要ります。',
            ),
          ),
        ].flat();
      }),
    ];
  },
});
