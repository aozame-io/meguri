/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Button, ButtonLink, ConfirmDialog, Notice } from '@najimu/ui/preact';
import { useId } from 'preact/hooks';

import { APPLY } from './applyPage';
import { linkTo } from './route';
import type { Kept } from './useKept';
import { say } from './words';

const DROP = say('Discard', '取り消す');

/** While the tables were changed and the database does not have it yet. */
export function Pending({ kept: { draft, dropDraft } }: { kept: Kept }) {
  const dropping = useId();
  if (draft === undefined) return null;
  return (
    <>
      <div className="pending">
        <Notice
          tone="warning"
          actions={
            <>
              <Button opens={dropping}>{DROP}</Button>
              <ButtonLink tone="primary" href={linkTo({ part: 'database', view: APPLY })}>
                {say('Look at the changes', '変更を確認')}
              </ButtonLink>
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
