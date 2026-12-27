/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Muted } from '@najimu/ui/preact';

import { Field } from './field';
import type { Need, Plan } from './migrate';
import type { Library } from './tables';
import { say } from './words';

const saysOf = ({ empty, unfit, example }: Need): string => {
  const [none, wrong] = [String(empty.length), String(unfit.length)];
  return [
    unfit.length > 0
      ? say(
          `${wrong} values do not fit, such as “${example}”.`,
          `合わない値が ${wrong} 件あります（例：「${example}」）。`,
        )
      : '',
    empty.length > 0
      ? say(`${none} rows have nothing there.`, `空のデータが ${none} 件あります。`)
      : '',
  ].join('');
};

/** What becomes of the rows that are there, and a field wherever somebody has to say it. */
export function Needs({ plan: { needs, notes }, library }: { plan: Plan; library: Library }) {
  if (needs.length + notes.length === 0) return null;
  return (
    <section>
      <h3>{say('The data that is there', '今あるデータ')}</h3>
      {notes.length > 0 && (
        <ul>
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {needs.map((need) => {
        const { table, field } = need;
        const title = say(
          `${table.title}: ${field.title} instead`,
          `「${table.title}」の「${field.title}」に代わりに入れる値`,
        );
        return (
          <div key={field.id} className="need">
            <p>{saysOf(need)}</p>
            <Field
              field={{ ...field, isRequired: false }}
              title={title}
              value={field.first}
              choices={library.choicesOf(field)}
            />
          </div>
        );
      })}
      {needs.length > 0 && (
        <Muted>
          {say(
            'What you leave out is empty then. The rest of the data stays as it is.',
            '入れないと、空になります。必須の項目には入れてください。ほかのデータはそのままです。',
          )}
        </Muted>
      )}
    </section>
  );
}
