/** What stood on boards before version 9: parts for one thing each, and tables that the app itself made out of its runs. */
import { formOf, readDiagram, writeDiagram, type FormField } from 'meguri/preact';

import { STATES } from './approvals';
import { BOARDS } from './appTables';
import { asideIn, boardOf, isFromTable, partsOf, TREE } from './form';
import { chartOf, listsOf, type Part } from './seedBoards';
import type { People } from './store';
import { ME, type Table } from './tables';
import { say } from './words';

/** The table with all that was sent, and the columns by which boards picked its rows. */
const [SENT, WHO, FLOW, BY] = ['@sent', '@who', '@flow', '@by'] as const;
/** What the list of the boards was called. */
const FORMS_BEFORE = say('Forms', '申請書');
const PICKED = { table: BOARDS, where: WHO, is: ME };
export const FORMS_THEN: Part = {
  id: 'forms',
  kind: 'rows',
  text: FORMS_BEFORE,
  data: PICKED,
  span: 2,
};

/** Until version 7 there were parts for one thing each. All of them are tables and charts of tables now. */
function partsFrom(part: FormField, people: People): readonly Part[] {
  const { id, kind, text, data, span } = part;
  const { for: whom, flow = '', whose = '', which } = data;
  const seen = { id, text, span };
  const own = whom === undefined ? {} : { for: whom };
  if (kind === 'orgChart')
    return [{ ...seen, kind: TREE, data: { ...chartOf(people).data, ...own } }];
  if (kind === 'people')
    return listsOf(people, id).map(({ data: shown, text: title = '', ...one }) => ({
      id: one.id,
      kind: one.kind,
      text: title,
      span,
      data: { ...shown, ...own },
    }));
  if (kind === 'boards')
    return [
      {
        ...seen,
        kind: 'rows',
        data: { ...(which === 'all' ? { table: BOARDS } : PICKED), ...own },
      },
    ];
  if (kind !== 'runs') return [part];
  const [first, second] = [
    ...(whose === '' ? [] : [[whose === 'mine' ? BY : WHO, ME] as const]),
    ...(flow === '' ? [] : [[FLOW, flow] as const]),
  ];
  return [
    {
      ...seen,
      kind: 'rows',
      data: {
        table: SENT,
        ...(first && { where: first[0], is: first[1] }),
        ...(second && { also: second[0], alsoIs: second[1] }),
        ...own,
      },
    },
  ];
}
export async function withTablesOnly(form: string, people: People): Promise<string> {
  const { columns, fields } = formOf(await readDiagram(form));
  const parts = fields.map((part) => partsFrom(part, people));
  const isSame = parts.every((own, i) => own.length === 1 && own[0] === fields[i]);
  return isSame ? form : writeDiagram(boardOf(parts.flat(), columns));
}
const rows = (name: string, text: string, data: Part['data'] = {}): Part => ({
  id: name,
  kind: 'rows',
  text,
  data,
  span: 2,
});
/** The page for each one as it was with version 8. */
export const pageForYou = ({ id, fields }: Table): string => {
  const [member] = fields.slice(2);
  return writeDiagram(
    boardOf(
      [
        FORMS_THEN,
        rows('waiting', say('Waits for you', '自分の判定待ち'), {
          table: SENT,
          where: WHO,
          is: ME,
        }),
        rows('mine', say('Sent by you', '自分が送信したもの'), { table: SENT, where: BY, is: ME }),
        rows('own', say('Your expenses', '自分の経費'), {
          table: id,
          where: member?.id ?? '',
          is: ME,
          opens: 'claims',
        }),
      ],
      2,
    ),
  );
};

/** Where the rows are now that went through some flow. */
export type Kept = {
  readonly table: Table;
  /** The columns that say who has it, and who asked for it. Without approvals there are none. */
  readonly turn?: string;
  readonly by?: string;
  /** The column that says how it stands. */
  readonly state?: string;
  /** The board on which a row opens. */
  readonly check?: string;
};
/** Before, a table had only what was approved. What is counted there stays the same, though the others are in it now. */
function approvedOnly(part: FormField, homes: readonly Kept[]): FormField {
  const { data } = part;
  const state = homes.find(({ table }) => table.id === data['table'])?.state;
  const [by, is] = (data['where'] ?? '') === '' ? ['where', 'is'] : ['also', 'alsoIs'];
  // With two conditions there is no room for a third
  if (state === undefined || !isFromTable(part) || (data[by] ?? '') !== '') return part;
  return { ...part, data: { ...data, [by]: state, [is]: STATES.done } };
}
/** The rows of what was sent are ordinary rows since version 9. A part that showed those of several flows becomes one for each table. */
export async function withoutSent(form: string, homes: ReadonlyMap<string, Kept>): Promise<string> {
  const fields = partsOf(await readDiagram(form));
  const all = [...new Map([...homes.values()].map((home) => [home.table.id, home])).values()];
  const partFor = (part: FormField, home: Kept, i: number, isAlone: boolean): Part => {
    const { data, text } = part;
    const asked = new Set([data['where'], data['also']]);
    const column = asked.has(WHO) ? home.turn : asked.has(BY) ? home.by : undefined;
    return {
      ...part,
      id: i === 0 ? part.id : crypto.randomUUID(),
      text: isAlone ? text : say(`${text} (${home.table.title})`, `${text}（${home.table.title}）`),
      data: {
        table: home.table.id,
        hides: asideIn(home.table),
        ...(column !== undefined && { where: column, is: ME }),
        ...(home.check !== undefined && { opens: home.check }),
        ...(data['for'] !== undefined && { for: data['for'] }),
      },
    };
  };
  const parts = fields.map((part): readonly Part[] => {
    const { data, text } = part;
    if (data['table'] === BOARDS)
      return [
        {
          ...part,
          text: text === FORMS_BEFORE ? say('Boards', 'ボード') : text,
          data: { table: BOARDS, ...(data['for'] !== undefined && { for: data['for'] }) },
        },
      ];
    if (data['table'] !== SENT) return [approvedOnly(part, all)];
    if (part.kind !== 'rows') return [];
    const flow = [
      [data['where'], data['is']],
      [data['also'], data['alsoIs']],
    ].find(([by]) => by === FLOW)?.[1];
    const only = flow === undefined ? undefined : homes.get(flow);
    const shown = flow === undefined ? all : only === undefined ? [] : [only];
    // Where nobody approves, nothing waits for anybody
    const isAsked = [data['where'], data['also']].includes(WHO);
    const own = isAsked ? shown.filter(({ turn }) => turn !== undefined) : shown;
    return own.map((home, i) => partFor(part, home, i, own.length === 1));
  });
  const isSame = parts.every((own, i) => own.length === 1 && own[0] === fields[i]);
  return isSame ? form : writeDiagram(boardOf(parts.flat()));
}
