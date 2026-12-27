/** The page where what was filled in is read. */
import { ArrowLeftIcon, PencilIcon, PrinterIcon, TrashIcon } from '@najimu/icons/react';
import {
  Button,
  ConfirmDialog,
  Heading,
  IconButton,
  MenuItem,
  MenuSeparator,
  SegmentedControl,
} from '@najimu/ui/react';
import { FormFields, formOf, type Diagram, type FormField } from 'meguri/react';
import { useMemo, useState } from 'react';

import { More } from './bars';
import type { Board } from './board';
import { asks, pagesOf, shownOf } from './form';
import type { Entry } from './kept';
import { BoardChoice, Listing } from './Listing';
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
  { id: 'screen', title: say('Screen', '画面') },
  { id: 'sheet', title: say('Paper', '紙') },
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
  const [isAsking, setAsking] = useState(false);
  const [over, setOver] = useState(0);
  const { form, answers, at } = entry;
  const { columns, fields } = formOf(form);
  const pages = pagesOf(shownOf(fields, answers));
  const filled = useMemo(() => ({ answers, at }), [answers, at]);
  return (
    <div className="page stack">
      <div className="bar">
        <IconButton icon={<ArrowLeftIcon />} label={BACK} onClick={() => onOpen()} />
        <h2>
          {title} <time dateTime={new Date(at).toISOString()}>{momentOf(at)}</time>
        </h2>
        <SegmentedControl
          label={say('How it is laid out', '並び')}
          items={VIEWS}
          value={view}
          onChange={setView}
        />
        <div className="tools">
          {view === 'sheet' && (
            <Button tone="primary" onClick={() => print()}>
              <PrinterIcon />
              {say('Print', '印刷')}
            </Button>
          )}
          <More label={say('With this entry', 'この内容の操作')}>
            <MenuItem
              title={say('Change', '入力し直す')}
              icon={<PencilIcon />}
              onClick={() => onChange(entry)}
            />
            <MenuSeparator />
            <MenuItem
              title={DELETE}
              tone="danger"
              icon={<TrashIcon />}
              onClick={() => setAsking(true)}
            />
          </More>
        </div>
      </div>
      <ConfirmDialog
        open={isAsking}
        onClose={() => setAsking(false)}
        title={say('Delete what was filled in?', '入力した内容を削除しますか？')}
        description={say('It cannot be undone.', '元に戻せません。')}
        confirmLabel={DELETE}
        onConfirm={() => onDelete(entry)}
      />
      {view === 'sheet' ? (
        <>
          {over > 0 && (
            <p className="wrong">
              {say(
                `${over} answers do not fit into their cells. Make those larger under “Make”.`,
                `枠に入りきらない答えが ${over} 個あります。「編集」の「印刷」で、赤い枠を大きくしてください。`,
              )}
            </p>
          )}
          <Sheets sheet={sheet} parts={fields} filled={filled} onOver={setOver} />
        </>
      ) : (
        <article className="paper">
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
    </div>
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
  if (board === undefined) return null;
  return (
    <>
      <BoardChoice boards={boards} chosen={board} onChoose={setChosen} />
      <Listing board={board} form={form} entries={entries} onOpen={shared.onOpen} />
    </>
  );
}
