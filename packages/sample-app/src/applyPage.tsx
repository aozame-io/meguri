/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The way of a change into the database: what it does, a trial on a copy of the rows, and only then the press that applies it. */
import { CodeIcon } from '@najimu/icons/preact';
import {
  Button,
  Card,
  ConfirmDialog,
  FormField,
  Muted,
  TextArea,
  TextField,
} from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';

import { Changes } from './changes';
import { changesIn } from './draft';
import { planFor } from './migrate';
import { MIGRATIONS } from './migrationPages';
import { nameFor } from './migrations';
import { Needs } from './needs';
import { Outcomes } from './outcomes';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import type { Rows, Values } from './store';
import { library, tablesOf } from './tables';
import { templateFor } from './template';
import { tried, type Trial } from './trial';
import type { Kept } from './useKept';
import { valuesIn } from './values';
import { lostIn } from './views';
import { say } from './words';

export const APPLY = 'apply';
const UP = 'up';
/** All that a trial went by. Another code or other rows need another one. */
type Tried = {
  readonly trial: Trial;
  readonly rows: Rows;
  readonly said: Values;
  readonly code: string | undefined;
};

type CodeProps = {
  kept: Kept;
  draft: Diagram;
  code: string | undefined;
  onCode: (code?: string) => void;
};
function Code({ kept: { database, changeCode }, draft, code, onCode }: CodeProps) {
  const leaving = useId();
  const change = (next?: string): void => {
    onCode(next);
    changeCode(next);
  };
  if (code === undefined)
    return (
      // Another element than below, or the same press would open what that button opens
      <div key="begin">
        <Button onClick={() => change(templateFor(UP, database, draft))}>
          <CodeIcon />
          {say('Move the data with JavaScript', 'JavaScript でデータを移す')}
        </Button>
      </div>
    );
  return (
    <>
      <FormField
        label={say('JavaScript that moves the data', 'データを移す JavaScript')}
        hint={say(
          'It runs apart from this page: it cannot reach the network or what is kept here. It is stopped after 5 seconds.',
          'このページとは切り離して動きます。通信や、ほかのデータには触れません。5 秒で終わらないと止まります。',
        )}
      >
        {(control) => (
          <TextArea
            {...control}
            className="code"
            rows={16}
            wrap="off"
            spellcheck={false}
            autoCapitalize="off"
            autoComplete="off"
            value={code}
            onInput={({ currentTarget: { value } }) => onCode(value)}
            onBlur={() => changeCode(code)}
          />
        )}
      </FormField>
      <div key="leave">
        <Button quiet opens={leaving}>
          {say('Go without JavaScript', 'JavaScript を使わない')}
        </Button>
      </div>
      <ConfirmDialog
        id={leaving}
        title={say('Take the code away?', '書いたコードを消しますか？')}
        description={say('It cannot be undone.', '元に戻せません。')}
        confirmLabel={say('Take it away', '消す')}
        tone="danger"
        onConfirm={() => change()}
      />
    </>
  );
}

/** What the change does, and what the rows need for it. */
function useTold({ database, rows, views, organization }: Kept, draft: Diagram) {
  return useMemo(() => {
    const next = tablesOf(draft);
    const lost = lostIn(views, tablesOf(database), next).map(
      (text) => ({ kind: 'gone', text }) as const,
    );
    return {
      changes: [...changesIn(database, draft, rows), ...lost],
      plan: planFor({ database, rows, organization }, draft),
      after: library(next, rows, organization),
    };
  }, [database, draft, rows, views, organization]);
}

export function Apply({ kept, user, go, draft }: PartProps & { draft: Diagram }) {
  const { database, rows, organization, applyDraft } = kept;
  const by = user?.name;
  const { changes, plan, after } = useTold(kept, draft);
  const nameRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState(kept.code);
  const [said, setSaid] = useState<Values>(() =>
    Object.fromEntries(plan.needs.map(({ field: { id, first } }) => [id, first])),
  );
  const [isRunning, setIsRunning] = useState(false);
  const [last, setLast] = useState<Tried>();
  const isLast = last?.rows === rows && last.said === said && last.code === code;
  const trial = isLast ? last.trial : undefined;

  const way = useMemo(
    () => ({ database, rows, organization, next: draft, said, by }),
    [database, rows, organization, draft, said, by],
  );
  // What goes by itself needs no press
  useEffect(() => {
    if (code !== undefined) return;
    void (async () => {
      setLast({ trial: await tried(way), rows: way.rows, said: way.said, code: undefined });
    })();
  }, [way, code]);
  const runCode = async (text: string): Promise<void> => {
    setIsRunning(true);
    const made = await tried({ ...way, code: { name: UP, text } });
    setLast({ trial: made, rows: way.rows, said: way.said, code: text });
    setIsRunning(false);
  };
  const apply = async (): Promise<void> => {
    if (trial === undefined) return;
    const told = { name: nameRef.current?.value ?? '', by, said, up: code };
    if (await applyDraft(trial.rows, rows, told)) go({ part: 'database', view: MIGRATIONS });
  };
  return (
    <>
      <Head back={linkTo({ part: 'database' })} title={say('Apply the changes', '変更を反映する')}>
        <Button
          tone="primary"
          disabled={trial === undefined || trial.wrong.length > 0}
          onClick={() => void apply()}
        >
          {say('Apply', '反映する')}
        </Button>
      </Head>
      <Card>
        <div className="changes">
          <FormField label={say('Name of the migration', 'マイグレーションの名前')}>
            {(control) => <TextField {...control} ref={nameRef} defaultValue={nameFor(changes)} />}
          </FormField>
          <Changes all={changes} />
        </div>
      </Card>
      <Card>
        <div className="changes">
          <form
            onSubmit={(event) => event.preventDefault()}
            onInput={({ currentTarget }) =>
              setSaid(
                valuesIn(
                  currentTarget,
                  plan.needs.map(({ field }) => field),
                ),
              )
            }
          >
            <Needs plan={plan} library={after} />
          </form>
          <Code kept={kept} draft={draft} code={code} onCode={setCode} />
        </div>
      </Card>
      <Card>
        <div className="changes" aria-live="polite">
          <h2>{say('Trial', '試した結果')}</h2>
          {code !== undefined && (
            <div>
              <Button busy={isRunning} onClick={() => void runCode(code)}>
                {say('Try it on a copy', '試しに流す')}
              </Button>
            </div>
          )}
          {trial === undefined ? (
            <Muted>
              {say(
                'It can be applied when a trial has worked.',
                '試しに流して問題がなければ、反映できます。',
              )}
            </Muted>
          ) : (
            <Outcomes trial={trial} />
          )}
        </div>
      </Card>
      <Muted>
        {say(
          'What the DB is now stays under “Snapshots”.',
          '反映する前の状態は「スナップショット」に残ります。',
        )}
      </Muted>
    </>
  );
}
