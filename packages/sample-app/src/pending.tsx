/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Button, ConfirmDialog, FormField, Muted, Notice, TextField } from '@najimu/ui/preact';
import { useId, useMemo, useRef } from 'preact/hooks';

import { Changes } from './changes';
import { changesIn } from './draft';
import { planFor } from './migrate';
import { nameFor } from './migrations';
import { Needs } from './needs';
import { library, tablesOf } from './tables';
import type { Kept } from './useKept';
import { valuesIn } from './values';
import { lostIn } from './views';
import { say } from './words';

const APPLY = say('Apply', '反映する');
const DROP = say('Discard', '取り消す');

const CHECK = say('Look at the changes', '変更を確認');
/** While the tables were changed and the database does not have it yet. */
export function Pending({ kept, by }: { kept: Kept; by: string | undefined }) {
  const { database, draft, rows, views, organization, applyDraft, dropDraft } = kept;
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [applying, dropping] = [useId(), useId()];
  const told = useMemo(() => {
    if (draft === undefined) return undefined;
    const plan = planFor({ database, rows, organization }, draft);
    const next = tablesOf(draft);
    const after = library(next, rows, organization);
    const lost = lostIn(views, tablesOf(database), next).map(
      (text) => ({ kind: 'gone', text }) as const,
    );
    return { changes: [...changesIn(database, draft, rows), ...lost], plan, after };
  }, [database, draft, rows, views, organization]);
  if (told === undefined) return null;
  const { changes, plan, after } = told;
  const apply = (): void => {
    const asked = plan.needs.map(({ field }) => field);
    const form = formRef.current;
    void applyDraft(form === null ? {} : valuesIn(form, asked), {
      name: nameRef.current?.value,
      by,
    });
  };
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
        description={
          <form ref={formRef} className="changes" onSubmit={(event) => event.preventDefault()}>
            <FormField label={say('Name of the migration', 'マイグレーションの名前')}>
              {(control) => (
                <TextField {...control} ref={nameRef} defaultValue={nameFor(changes)} />
              )}
            </FormField>
            <Changes all={changes} />
            <Needs plan={plan} library={after} />
            <Muted>
              {say(
                'What the DB is now stays under “Snapshots”.',
                '反映する前の状態は「スナップショット」に残ります。',
              )}
            </Muted>
          </form>
        }
        confirmLabel={APPLY}
        tone={changes.some(({ kind }) => kind === 'gone') ? 'danger' : 'primary'}
        onConfirm={apply}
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
