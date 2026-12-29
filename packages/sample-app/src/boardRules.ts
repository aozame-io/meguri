/** What the parts of a board have to have before it works. */
import { workflowOf, type WorkflowRules } from 'meguri/preact';

import { asksIn, BUTTON, CHOICE, isFromTable, isList, isShown, PARTS, TREE } from './form';
import { askedBy, upIn } from './summary';
import type { Table } from './tables';
import type { Flow } from './useKept';
import { awaitedIn, startsIn } from './waits';
import { say } from './words';

/** The flow has no such button, or several with which it can begin. */
function isLost(flow: Flow | undefined, answer: string): boolean {
  if (flow === undefined) return false;
  const way = workflowOf(flow.drawing);
  const starts = startsIn(way);
  return answer === '' ? starts.length > 0 : ![...starts, ...awaitedIn(way)].includes(answer);
}
/** The parts can stand anywhere, but have to be complete. */
export const rulesOfBoard = (
  tables: readonly Table[],
  flows: Readonly<Record<string, Flow>>,
): WorkflowRules => ({
  steps: PARTS,
  // Nothing on a board is joined by lines
  joins: () => false,
  check: ({ steps }) =>
    steps.flatMap(({ id, kind, text, data }, i) => {
      const told = (is: boolean, says: string): { on: string; text: string }[] =>
        is ? [{ on: id, text: says }] : [];
      const isField = asksIn(kind);
      const { table, way, of, by, where } = askedBy(data, tables);
      return [
        ...told(
          isField &&
            steps.findIndex((one) => asksIn(one.kind) && one.text.trim() === text.trim()) < i,
          say(`“${text}” is there twice.`, `「${text}」が 2 つあります。名前を変えてください。`),
        ),
        ...told(
          (kind === CHOICE || isShown({ kind })) && table === undefined,
          say(`Say which table “${text}” is from.`, `「${text}」で使うテーブルを選んでください。`),
        ),
        ...told(
          table !== undefined &&
            isFromTable({ kind }) &&
            !isList(kind) &&
            way !== 'count' &&
            of === undefined,
          say(`Say which number “${text}” counts.`, `「${text}」で数える項目を選んでください。`),
        ),
        ...told(
          table !== undefined && kind === 'chart' && by === undefined,
          say(`Say what “${text}” goes by.`, `「${text}」を何ごとに分けるか選んでください。`),
        ),
        ...told(
          table !== undefined && (data['where'] ?? '') !== '' && where === undefined,
          say(
            `What “${text}” picks its rows by is gone.`,
            `「${text}」を絞り込む項目がもうありません。選び直してください。`,
          ),
        ),
        ...told(
          table !== undefined && kind === TREE && upIn(table) === undefined,
          say(
            `No row of the table of “${text}” is in another one. Choose one that refers to itself.`,
            `「${text}」には、自分のテーブルを参照する項目（「上の部署」など）があるテーブルを選んでください。`,
          ),
        ),
        ...told(
          kind === BUTTON && !Object.hasOwn(flows, data['flow'] ?? ''),
          say(
            `Say which flow “${text}” begins.`,
            `「${text}」を押したときに始めるフローを選んでください。`,
          ),
        ),
        ...told(
          kind === BUTTON && isLost(flows[data['flow'] ?? ''], data['answer'] ?? ''),
          say(
            `Say which button of its flow “${text}” is.`,
            `「${text}」が、フローのどのボタンなのかを選んでください。`,
          ),
        ),
      ];
    }),
});
