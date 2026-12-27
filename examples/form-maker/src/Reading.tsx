/** The page where what was filled in is read. */
import { Button, Heading, SegmentedControl, Select } from '@najimu/ui/react';
import { FormFields, formOf, type Diagram, type FormField } from 'meguri/react';
import { useMemo, useState } from 'react';

import type { Board } from './board';
import { asks, pagesOf, shownOf } from './form';
import type { Entry } from './kept';
import { Listing } from './Listing';
import { momentOf, saidOf } from './said';
import { Sheets } from './Sheets';
import { BACK, DELETE, say } from './words';

function Said({ part, answer }: { part: FormField; answer: string | undefined }) {
  if (!asks(part)) return <Heading level={3}>{part.text}</Heading>;
  return (
    <dl className="said">
      <dt>{part.text}</dt>
      <dd className={answer === undefined ? 'soft' : undefined}>
        {saidOf(part, answer) || say('No answer', '未入力')}
      </dd>
    </dl>
  );
}

const VIEWS = [
  { id: 'screen', title: say('For the screen', '画面の並び') },
  { id: 'sheet', title: say('On paper', '印刷の並び') },
] as const;
type Shared = {
  title: string;
  /** That of now, also for what was filled in before: it is only how it is printed. */
  sheet: Diagram;
  onOpen: (id?: string) => void;
  onChange: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
};
function One({ entry, title, sheet, onOpen, onChange, onDelete }: Shared & { entry: Entry }) {
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('screen');
  const [over, setOver] = useState(0);
  const { form, answers, at } = entry;
  const { columns, fields } = formOf(form);
  const pages = pagesOf(shownOf(fields, answers));
  const filled = useMemo(() => ({ answers, at }), [answers, at]);
  return (
    <>
      <div className="row">
        <Button onClick={() => onOpen()}>{BACK}</Button>
        <SegmentedControl
          label={say('How it is laid out', '並び')}
          items={VIEWS}
          value={view}
          onChange={setView}
        />
        {view === 'sheet' && (
          <Button tone="primary" onClick={() => print()}>
            {say('Print', '印刷')}
          </Button>
        )}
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
        <span className="soft">{momentOf(at)}</span>
      </div>
      {view === 'sheet' ? (
        <>
          {over > 0 && (
            <p className="wrong">
              {say(
                `${over} answers do not fit into their cells. Make those larger under “Make”.`,
                `枠に入りきらない答えが ${over} 個あります。「編集」の「印刷の並び」で、赤い枠を大きくしてください。`,
              )}
            </p>
          )}
          <Sheets sheet={sheet} parts={fields} filled={filled} onOver={setOver} />
        </>
      ) : (
        <article className="paper">
          <Heading level={2}>{title}</Heading>
          {pages.map((page) => (
            <section key={page.id} className="stack">
              {page.title !== '' && <Heading level={3}>{page.title}</Heading>}
              <FormFields form={{ columns, fields: page.fields }}>
                {(part) => <Said part={part} answer={answers[part.id]} />}
              </FormFields>
            </section>
          ))}
        </article>
      )}
    </>
  );
}

type Props = Shared & {
  /** That of now: the boards go by its parts. */
  form: Diagram;
  boards: readonly Board[];
  entries: readonly Entry[];
  open: string | undefined;
};
export function Reading({ form, boards, entries, open, ...shared }: Props) {
  const [chosen, setChosen] = useState('');
  const entry = entries.find(({ id }) => id === open);
  const board = boards.find(({ id }) => id === chosen) ?? boards[0];
  if (entry !== undefined) return <One key={entry.id} entry={entry} {...shared} />;
  return (
    <>
      {boards.length > 1 && (
        <div className="row">
          <Select
            aria-label={say('Board', '一覧')}
            value={board?.id}
            onChange={(event) => setChosen(event.currentTarget.value)}
          >
            {boards.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </div>
      )}
      {board !== undefined && (
        <Listing board={board} form={form} entries={entries} onOpen={shared.onOpen} />
      )}
    </>
  );
}
