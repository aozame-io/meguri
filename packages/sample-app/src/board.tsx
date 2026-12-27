/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A board as it is used: its fields, and the buttons that begin a flow with what stands in them. */
import { Button } from '@najimu/ui/preact';
import { FormFields, formOf } from 'meguri/preact';
import { useRef, useState } from 'preact/hooks';

import { Field } from './field';
import { waitsFor } from './flow';
import { BUTTON, fieldOf, isShown } from './form';
import type { PartProps } from './part';
import type { Seen } from './rowsPart';
import { begun, stuckAt } from './run';
import { Shown } from './shown';
import type { Run, Values } from './store';
import type { Board } from './useKept';
import { isFor } from './user';
import { valuesIn } from './values';
import { say } from './words';

type Props = Pick<PartProps, 'user' | 'kept' | 'tables' | 'library'> & {
  id: string;
  board: Board;
  /** The one that was sent back, to be changed here. */
  run?: Run;
  /** Where a row leads that the board shows. */
  hrefFor?: (seen: Seen) => string;
  /** It went on its way. */
  onDone?: () => void;
};
export function Filling({ id, board, run, user, kept, tables, library, hrefFor, onDone }: Props) {
  const [wrong, setWrong] = useState<Values>({});
  const [says, setSays] = useState('');
  /** How often it was used: after each time the fields are empty again. */
  const [times, setTimes] = useState(0);
  /** The button that is at work. There can be several, each with its own flow. */
  const [busy, setBusy] = useState<string>();
  const ref = useRef<HTMLFormElement>(null);
  // Not only out of sight: what is for others is not asked for either
  const all = formOf(board.form);
  const parts = {
    ...all,
    fields: all.fields.filter(
      ({ kind, data }) =>
        isFor(kept.organization, user, data['for']) &&
        // What was sent back goes on in the flow that it is in
        (run === undefined || kind !== BUTTON || data['flow'] === run.flow),
    ),
  };
  const fields = parts.fields.flatMap((part) => fieldOf(part) ?? []);
  const first = parts.fields.find(({ kind }) => kind === BUTTON);
  const press = async (button: string, flow = ''): Promise<void> => {
    if (ref.current === null || busy !== undefined) return;
    const values = valuesIn(ref.current, fields);
    const next = begun(
      { by: user?.name, board: id, flow, fields, values, before: run },
      kept.flows,
      {
        tables,
        library,
      },
    );
    if (!('run' in next)) {
      setWrong(next.wrong);
      setSays(next.text ?? say('Some fields are not right yet.', '直すところがあります。'));
      return;
    }
    setWrong({});
    setBusy(button);
    const isKept = await kept.putRun(next.run, next.fresh);
    setBusy(undefined);
    // The page says itself that it failed
    setSays('');
    if (!isKept) return;
    const who = waitsFor(next.run);
    const homes = next.fresh.flatMap(({ table }) => tables.find((one) => one.id === table) ?? []);
    const names = homes.map(({ title }) => title);
    if (who !== undefined)
      setSays(say(`It waits for ${who} to approve it.`, `${who}の承認待ちになりました。`));
    else if (stuckAt(next.run, { tables, library }) === undefined)
      setSays(
        names.length === 0
          ? say('The flow is done.', 'フローが終わりました。')
          : say(`Saved in ${names.join(', ')}.`, `「${names.join('」「')}」に保存しました。`),
      );
    setTimes(times + 1);
    onDone?.();
  };
  return (
    <form
      key={times}
      ref={ref}
      className={parts.fields.some(isShown) ? 'form' : 'form box'}
      aria-label={board.name}
      noValidate
      onSubmit={(event) => event.preventDefault()}
    >
      <FormFields form={parts}>
        {(part) => {
          if (isShown(part))
            return (
              <div className="shown">
                <Shown
                  part={part}
                  library={library}
                  kept={kept}
                  user={user}
                  board={id}
                  {...(hrefFor !== undefined && { hrefFor })}
                />
              </div>
            );
          const field = fieldOf(part);
          return field === undefined ? (
            <Button
              {...(part === first && { tone: 'primary' })}
              busy={busy === part.id}
              onClick={() => void press(part.id, part.data['flow'])}
            >
              {part.text}
            </Button>
          ) : (
            <Field
              field={field}
              title={part.text}
              value={run?.said.find(({ title }) => title === part.text)?.value ?? field.first}
              error={wrong[part.id]}
              choices={library.choicesOf(field)}
            />
          );
        }}
      </FormFields>
      <p role="status">{says}</p>
    </form>
  );
}
