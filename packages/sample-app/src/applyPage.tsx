/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The changes that wait, on their way into the database. */
import { FormField, TextField } from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';
import { useRef } from 'preact/hooks';

import { MIGRATIONS } from './migrationPages';
import { nameFor } from './migrations';
import { Moving, type Tried } from './moving';
import type { PartProps } from './part';
import { linkTo } from './route';
import { UP } from './trial';
import { say } from './words';

export const APPLY = 'apply';

export function Apply({ kept, user, go, draft }: PartProps & { draft: Diagram }) {
  const by = user?.name;
  const nameRef = useRef<HTMLInputElement>(null);
  const apply = async ({ trial, rows, said, code }: Tried): Promise<void> => {
    const told = { name: nameRef.current?.value ?? '', by, said, code };
    if (await kept.applyDraft(trial.rows, rows, told)) go({ part: 'database', view: MIGRATIONS });
  };
  return (
    <Moving
      kept={kept}
      by={by}
      title={say('Apply the changes', '変更を反映する')}
      back={linkTo({ part: 'database' })}
      does={say('Apply', '反映する')}
      next={draft}
      name={UP}
      code={kept.code}
      onCode={kept.changeCode}
      onApply={(tried) => void apply(tried)}
      renderFirst={(changes) => (
        <FormField label={say('Name of the migration', 'マイグレーションの名前')}>
          {(control) => <TextField {...control} ref={nameRef} defaultValue={nameFor(changes)} />}
        </FormField>
      )}
    />
  );
}
