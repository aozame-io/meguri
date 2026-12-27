/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Button, ConfirmDialog, Notice } from '@najimu/ui/preact';
import { useId, useMemo } from 'preact/hooks';

import { changesIn, type Change } from './draft';
import type { Kept } from './useKept';
import { say } from './words';

const APPLY = say('Apply', '反映する');
const DROP = say('Discard', '取り消す');

const CHECK = say('Look at the changes', '変更を確認');
const KINDS = [
  { kind: 'gone', title: say('Deleted', '消えるもの') },
  { kind: 'other', title: say('Changed', '変わるもの') },
  { kind: 'added', title: say('New', '増えるもの') },
] as const;

/** What is lost comes first. */
function Changes({ all }: { all: readonly Change[] }) {
  return (
    <div className="changes">
      {KINDS.map(({ kind, title }) => {
        const own = all.filter((one) => one.kind === kind);
        return own.length === 0 ? null : (
          <section key={kind}>
            <h3>{title}</h3>
            <ul>
              {own.map(({ text }) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** While the tables were changed and the database does not have it yet. */
export function Pending({ kept }: { kept: Kept }) {
  const { database, draft, rows, applyDraft, dropDraft } = kept;
  const [applying, dropping] = [useId(), useId()];
  const changes = useMemo(
    () => (draft === undefined ? [] : changesIn(database, draft, rows)),
    [database, draft, rows],
  );
  if (draft === undefined) return null;
  return (
    <>
      <div className="pending">
        <Notice
          tone="warning"
          actions={
            <>
              <Button opens={dropping}>{DROP}</Button>
              <Button tone="primary" opens={applying}>
                {CHECK}
              </Button>
            </>
          }
        >
          {say(
            'There are changes of the tables that the DB does not have yet.',
            'まだ反映していない変更があります。',
          )}
        </Notice>
      </div>
      <ConfirmDialog
        id={applying}
        title={say('Apply the changes to the DB?', '変更を DB に反映しますか？')}
        description={<Changes all={changes} />}
        confirmLabel={APPLY}
        tone={changes.some(({ kind }) => kind === 'gone') ? 'danger' : 'primary'}
        onConfirm={applyDraft}
      />
      <ConfirmDialog
        id={dropping}
        title={say('Discard the changes?', 'まだ反映していない変更を取り消しますか？')}
        description={say('The tables are again as the DB has them.', 'いまの DB の形に戻ります。')}
        confirmLabel={DROP}
        tone="danger"
        onConfirm={dropDraft}
      />
    </>
  );
}
