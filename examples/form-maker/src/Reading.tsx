/** The page where what was filled in is read. */
import { Button, Heading } from '@najimu/ui/react';
import { FormFields, formOf, type FormField } from 'meguri/react';

import { asks, linesOf, pagesOf, shownOf } from './form';
import type { Entry } from './kept';
import { BACK, DELETE, lang, say } from './words';

const day = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' });
const dayOnly = new Intl.DateTimeFormat(lang, { dateStyle: 'long' });

function saidOf({ kind, data }: FormField, answer = ''): string {
  if (answer === '') return say('No answer', '未入力');
  if (kind === 'date') return dayOnly.format(new Date(`${answer}T00:00`));
  if (kind === 'many') return linesOf(answer).join(say(', ', '、'));
  if (kind === 'number') return `${answer}${lang === 'ja' ? '' : ' '}${data['unit'] ?? ''}`.trim();
  return kind === 'scale' ? `${answer} / ${data['most'] ?? '5'}` : answer;
}

function Said({ part, answer }: { part: FormField; answer: string | undefined }) {
  if (!asks(part)) return <Heading level={3}>{part.text}</Heading>;
  return (
    <dl className="said">
      <dt>{part.text}</dt>
      <dd className={answer === undefined ? 'soft' : undefined}>{saidOf(part, answer)}</dd>
    </dl>
  );
}

/** The first answers, to tell one from the others. */
const shortOf = ({ form, answers }: Entry): string =>
  formOf(form)
    .fields.flatMap(({ id, kind }) =>
      answers[id] === undefined || kind === 'yes' ? [] : [linesOf(answers[id]).join(' ')],
    )
    .slice(0, 2)
    .join(' / ');

type Props = {
  entries: readonly Entry[];
  open: string | undefined;
  onOpen: (id?: string) => void;
  onChange: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
};
export function Reading({ entries, open, onOpen, onChange, onDelete }: Props) {
  const entry = entries.find(({ id }) => id === open);
  if (entries.length === 0)
    return (
      <p className="soft">
        {say(
          'Nothing was filled in yet. What you save under “Fill in” is here.',
          'まだ何もありません。「入力」で保存したものが、ここに並びます。',
        )}
      </p>
    );
  if (entry === undefined)
    return (
      <ul className="entries">
        {entries.map((one) => (
          <li key={one.id}>
            <button type="button" className="entry" onClick={() => onOpen(one.id)}>
              <span>{shortOf(one) || say('No answers', '答えなし')}</span>
              <span className="soft">{day.format(new Date(one.at))}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  const { form, answers, at } = entry;
  const { columns, fields } = formOf(form);
  const pages = pagesOf(shownOf(fields, answers));
  return (
    <>
      <div className="row">
        <Button onClick={() => onOpen()}>{BACK}</Button>
        <Button onClick={() => onChange(entry)}>{say('Change', '入力し直す')}</Button>
        <Button
          onClick={() => {
            const isSure = confirm(
              say('Delete it? It cannot be undone.', '削除しますか？元に戻せません。'),
            );
            if (isSure) onDelete(entry);
          }}
        >
          {DELETE}
        </Button>
        <span className="soft">{day.format(new Date(at))}</span>
      </div>
      <article className="paper">
        {pages.map((page) => (
          <section key={page.id} className="stack">
            {page.title !== '' && <Heading level={2}>{page.title}</Heading>}
            <FormFields form={{ columns, fields: page.fields }}>
              {(part) => <Said part={part} answer={answers[part.id]} />}
            </FormFields>
          </section>
        ))}
      </article>
    </>
  );
}
