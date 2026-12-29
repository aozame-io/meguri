/** The tables of the first start put together again, to be read: each view is one that anybody could have made. */
import type { People, View } from './store';
import type { Table } from './tables';
import { say } from './words';

type Of = {
  readonly people: People;
  readonly expenses?: Table | undefined;
  /** The table with what was decided. Its second column is what it is about. */
  readonly records?: Table | undefined;
};
const idsOf = (table: Table): string[] => table.fields.map(({ id }) => id);
export function firstViews({
  people: { units, members },
  expenses,
  records,
}: Of): Record<string, View> {
  const [number = '', title = '', by = '', ...rest] = expenses === undefined ? [] : idsOf(expenses);
  const [category = '', amount = '', day = ''] = rest;
  const [state = '', turn = ''] = rest.slice(5);
  const whose = [by, `${by}/${members.unit}`, `${by}/${members.title}`];
  const about = records?.fields[1];
  const known = expenses !== undefined && about?.refers?.table === expenses.id;
  return {
    ...(expenses !== undefined && {
      'all-expenses': {
        name: say('Expenses with units and titles', '経費の一覧（部署と役職つき）'),
        table: expenses.id,
        fields: [number, title, ...whose, category, amount, day, state, turn],
      },
    }),
    roster: {
      name: say('Who is who', '社員名簿（上の部署つき）'),
      table: members.table,
      fields: [members.name, members.unit, `${members.unit}/${units.parent}`, members.title],
    },
    ...(known &&
      records !== undefined && {
        decisions: {
          name: say('Approvals with their expenses', '承認の記録（経費の内容つき）'),
          table: records.id,
          fields: [
            ...idsOf(records).slice(1),
            ...[by, category, amount].map((id) => `${about.id}/${id}`),
          ],
        },
      }),
  };
}
