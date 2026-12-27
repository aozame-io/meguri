/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A board as it is used: its fields, and the buttons that begin a flow with what stands in them. */
import { Button } from '@najimu/ui/preact';
import { FormFields, formOf } from 'meguri/preact';
import { useRef, useState } from 'preact/hooks';

import { Field } from './field';
import { waitsFor } from './flow';
import { fieldOf, fieldsOn, isShown } from './form';
import type { PartProps } from './part';
import type { Seen } from './rowsPart';
import { begun, stuckAt } from './run';
import { Shown } from './shown';
import type { Run, Values } from './store';
import type { Board } from './useKept';
import { valuesIn } from './values';
import { say } from './words';

type Props = Pick<PartProps, 'kept' | 'tables' | 'library'> & {
  id: string;
  board: Board;
  /** The one that was sent back, to be changed here. */
  run?: Run;
  /** Where a row leads that the board shows. */
  hrefFor?: (seen: Seen) => string;
  /** It went on its way. */
  onDone?: () => void;
};
export function Filling({ id, board, run, kept, tables, library, hrefFor, onDone }: Props) {
  const [wrong, setWrong] = useState<Values>({});
  const [says, setSays] = useState('');
  /** How often it was used: after each time the fields are empty again. */
  const [times, setTimes] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const parts = formOf(board.form);
  const fields = fieldsOn(board);
  const press = async (flow: string): Promise<void> => {
    if (ref.current === null || isBusy) return;
    const values = valuesIn(ref.current, fields);
    const next = begun({ board: id, flow, fields, values, before: run }, kept.flows, {
      tables,
      library,
    });
    if (!('run' in next)) {
      setWrong(next.wrong);
      setSays(next.text ?? say('Some fields are not right yet.', '直すところがあります。'));
      return;
    }
    setWrong({});
    setIsBusy(true);
    const isKept = await kept.putRun(next.run, next.fresh);
    setIsBusy(false);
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
                  tables={tables}
                  library={library}
                  boards={kept.boards}
                  {...(hrefFor !== undefined && { hrefFor })}
                />
              </div>
            );
          const field = fieldOf(part);
          return field === undefined ? (
            <Button
              tone="primary"
              busy={isBusy}
              onClick={() => void press(part.data['flow'] ?? '')}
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
