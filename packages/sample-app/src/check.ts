/** Whether rows are fit for their tables, as a DB would say it when they are put in. */
import type { Rows } from './store';
import { askedOf, valueOf, type Field, type Table } from './tables';
import { say } from './words';

const FORMS: Readonly<Partial<Record<Field['asks'], RegExp>>> = {
  date: /^\d{4}-\d{2}-\d{2}$/u,
  time: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/u,
  yesNo: /^(?:true|false)$/u,
};
type Wrong = {
  /** The same as long as nobody changes the value or what the field takes. */
  readonly key: string;
  readonly text: string;
};
/** What each field of the rows cannot have. */
function wrongIn(tables: readonly Table[], rows: Rows): Wrong[] {
  const valuesOf = (field: Field['refers']): Set<string> => {
    const table = tables.find(({ id }) => id === field?.table);
    const target = table?.fields.find(({ id }) => id === field?.field);
    return new Set(target ? (rows[table?.id ?? ''] ?? []).map((row) => valueOf(row, target)) : []);
  };
  return tables.flatMap((table) =>
    askedOf(table).flatMap((field) => {
      const known = field.refers && valuesOf(field.refers);
      const seen = new Set<string>();
      const whyNot = (value: string): string | undefined => {
        if (value === '')
          return field.isRequired ? say('has to be filled in', '必須ですが、空です') : undefined;
        if (field.isUnique && seen.has(value))
          return say(`has “${value}” twice`, `「${value}」が 2 回出てきます（重複なしの項目）`);
        seen.add(value);
        if (known !== undefined)
          return known.has(value)
            ? undefined
            : say(`has no row ${value} to refer to`, `参照先に ${value} のデータがありません`);
        const isFit =
          field.asks === 'number'
            ? Number.isFinite(Number(value)) && (!field.isWhole || Number.isInteger(Number(value)))
            : FORMS[field.asks]?.test(value) !== false;
        return isFit ? undefined : say(`cannot be “${value}”`, `「${value}」は入れられません`);
      };
      return (rows[table.id] ?? []).flatMap((row): Wrong[] => {
        const value = valueOf(row, field);
        const why = whyNot(value);
        if (why === undefined) return [];
        return [
          {
            key: JSON.stringify([table.id, row.id, field.id, why]),
            text: say(
              `${table.title}, No. ${row.id}: ${field.title} ${why}.`,
              `「${table.title}」の番号 ${row.id}：「${field.title}」は${why}。`,
            ),
          },
        ];
      });
    }),
  );
}
type Side = { readonly tables: readonly Table[]; readonly rows: Rows };
/** What is wrong now and was not before. What nobody minded until now is no reason to stop. */
export function newlyWrong(before: Side, after: Side): string[] {
  const known = new Set(wrongIn(before.tables, before.rows).map(({ key }) => key));
  return wrongIn(after.tables, after.rows).flatMap(({ key, text }) =>
    known.has(key) ? [] : [text],
  );
}
