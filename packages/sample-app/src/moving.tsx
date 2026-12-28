/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The way from the tables that are there to others: what it does, a trial on a copy of the rows, and only then the press for it. */
import { Button, Card, Heading, Muted, Stack } from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';

import { Changes } from './changes';
import { Code } from './code';
import { changesIn } from './draft';
import { planFor } from './migrate';
import { Needs } from './needs';
import { Outcomes } from './outcomes';
import { Head } from './part';
import type { Change, Rows, Values } from './store';
import { library, tablesOf } from './tables';
import { triedBoth, type Trial, type Way } from './trial';
import type { Kept } from './useKept';
import { valuesIn } from './values';
import { lostIn } from './views';
import { say } from './words';

/** All that a trial went by. Another code or other rows need another one. */
export type Tried = {
  readonly trial: Trial;
  readonly rows: Rows;
  readonly said: Values;
  readonly code: string | undefined;
};
type Props = {
  kept: Kept;
  by: string | undefined;
  title: string;
  /** Where the way back leads. */
  back: string;
  /** What the press is called. */
  does: string;
  next: Diagram;
  name: Way;
  /** The code that is there already. */
  code: string | undefined;
  begun?: string | undefined;
  onCode?: (code?: string) => void;
  /** Said where it does not go without code. */
  lacking?: ComponentChildren;
  onApply: (tried: Tried) => void;
  /** Before the changes. */
  renderFirst?: (changes: readonly Change[]) => ComponentChildren;
};

/** What the change does, and what the rows need for it. */
function useTold({ database, rows, views, organization }: Kept, next: Diagram) {
  return useMemo(() => {
    const tables = tablesOf(next);
    const lost = lostIn(views, tablesOf(database), tables).map(
      (text) => ({ kind: 'gone', text }) as const,
    );
    return {
      changes: [...changesIn(database, next, rows), ...lost],
      plan: planFor({ database, rows, organization }, next),
      after: library(tables, rows, organization),
    };
  }, [database, next, rows, views, organization]);
}

export function Moving({ kept, by, next, name, lacking, onApply, ...rest }: Props) {
  const { title, back, does, begun, onCode, renderFirst } = rest;
  const { database, rows, organization } = kept;
  const { changes, plan, after } = useTold(kept, next);
  const [code, setCode] = useState(rest.code);
  const [said, setSaid] = useState<Values>(() =>
    Object.fromEntries(plan.needs.map(({ field: { id, first } }) => [id, first])),
  );
  const [isRunning, setIsRunning] = useState(false);
  const [last, setLast] = useState<Tried>();
  const isLast = last?.rows === rows && last.said === said && last.code === code;
  const trial = isLast ? last.trial : undefined;
  const isLacking = code === undefined && lacking !== undefined;

  const move = useMemo(
    () => ({ database, rows, organization, next, said, by }),
    [database, rows, organization, next, said, by],
  );
  // What goes by itself needs no press
  useEffect(() => {
    if (code !== undefined || isLacking) return;
    void (async () => {
      const made = await triedBoth(move, name);
      setLast({ trial: made, rows: move.rows, said: move.said, code: undefined });
    })();
  }, [move, name, code, isLacking]);
  const runCode = async (text: string): Promise<void> => {
    setIsRunning(true);
    const made = await triedBoth(move, name, text);
    setLast({ trial: made, rows: move.rows, said: move.said, code: text });
    setIsRunning(false);
  };
  return (
    <>
      <Head back={back} title={title}>
        <Button
          tone="primary"
          disabled={trial === undefined || trial.wrong.length > 0}
          onClick={() => last && onApply(last)}
        >
          {does}
        </Button>
      </Head>
      <Card>
        <Stack className="changes" gap="m">
          {renderFirst?.(changes)}
          <Changes all={changes} />
        </Stack>
      </Card>
      <Card>
        <Stack className="changes" gap="m">
          <form
            onSubmit={(event) => event.preventDefault()}
            onInput={({ currentTarget }) => {
              const asked = plan.needs.map(({ field }) => field);
              setSaid(valuesIn(currentTarget, asked));
            }}
          >
            <Needs plan={plan} library={after} />
          </form>
          {isLacking ? lacking : null}
          <Code
            name={name}
            now={database}
            next={next}
            code={code}
            begun={begun}
            onCode={setCode}
            onDone={onCode}
          />
        </Stack>
      </Card>
      {!isLacking && (
        <Card>
          <Stack className="changes" gap="m" aria-live="polite">
            <Heading level={2}>{say('Trial', '試した結果')}</Heading>
            {code !== undefined && (
              <div>
                <Button busy={isRunning} onClick={() => void runCode(code)}>
                  {say('Try it on a copy', '写しで試す')}
                </Button>
              </div>
            )}
            {trial === undefined ? (
              <Muted>
                {say(
                  'It can be applied when a trial has worked.',
                  '写しで試して問題がなければ、反映できます。',
                )}
              </Muted>
            ) : (
              <Outcomes trial={trial} />
            )}
          </Stack>
        </Card>
      )}
      <Muted>
        {say(
          'What the DB is now stays under “Snapshots”.',
          '反映する前の状態は「スナップショット」に残ります。',
        )}
      </Muted>
    </>
  );
}
