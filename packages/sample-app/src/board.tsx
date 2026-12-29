/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A board as it is used: its fields, and the buttons that begin a flow with what stands in them. It can be opened on a row of the DB, which it shows then. */
import { Button, DataList } from '@najimu/ui/preact';
import { FormFields, formOf, type StepData } from 'meguri/preact';
import { useRef, useState } from 'preact/hooks';

import { Field } from './field';
import { BUTTON, fieldOf, isShown, mayChange } from './form';
import { isAwaited, isMeant } from './meant';
import type { PartProps } from './part';
import { pressed, saidWith, type OpenRow } from './press';
import type { Seen } from './rowsPart';
import { keyIn, saidOf } from './sets';
import { Shown } from './shown';
import type { Values } from './store';
import { askedBy } from './summary';
import { OPEN_ROW, type Library } from './tables';
import type { Board } from './useKept';
import { isFor } from './user';
import { valuesIn } from './values';
import { say } from './words';

/** What such a part goes by, with the row in it that is open. */
function openedIn(data: StepData, open: OpenRow | undefined, { sources }: Library): StepData {
  if (![data['is'], data['alsoIs']].includes(OPEN_ROW)) return data;
  const { where, also } = askedBy(data, sources);
  const own = (field: typeof where, asked = ''): string =>
    // Without one there is nothing to see
    asked === OPEN_ROW && field !== undefined ? keyIn(field, open) || OPEN_ROW : asked;
  return { ...data, is: own(where, data['is']), alsoIs: own(also, data['alsoIs']) };
}
type Props = Pick<PartProps, 'user' | 'kept' | 'tables' | 'library'> & {
  board: Board;
  /** The row that it is opened on. */
  open?: OpenRow;
  /** Where a row leads that the board shows. */
  hrefFor?: (seen: Seen) => string;
  /** The flow went to its end. */
  onDone?: () => void;
};
export function Filling({ board, open, user, kept, tables, library, hrefFor, onDone }: Props) {
  const [wrong, setWrong] = useState<Values>({});
  const [says, setSays] = useState('');
  /** How often it was used: after each time the fields are empty again. */
  const [times, setTimes] = useState(0);
  /** The button that is at work. There can be several, each with its own flow. */
  const [busy, setBusy] = useState<string>();
  const ref = useRef<HTMLFormElement>(null);
  const all = formOf(board.form);
  // Not only out of sight: what is for others is not asked for either
  const seen = all.fields.filter(({ data }) => isFor(kept.organization, user, data['for']));
  const fields = seen
    .filter((part) => open === undefined || mayChange(part))
    .flatMap((part) => fieldOf(part) ?? []);
  const inRow = saidWith({ fields: [], values: {}, open }, library);
  const parts = {
    ...all,
    fields: seen.filter(
      (part) =>
        part.kind !== BUTTON ||
        (isMeant(part, inRow, { user, kept }) && isAwaited(part.data, kept.flows, open)),
    ),
  };
  const first = parts.fields.find(({ kind }) => kind === BUTTON);
  const press = async (button: string, { flow = '', answer }: StepData): Promise<void> => {
    if (ref.current === null || busy !== undefined) return;
    const values = valuesIn(ref.current, fields);
    const next = pressed({ by: user?.name, flow, answer, fields, values, open }, kept.flows, {
      tables,
      library,
    });
    if (!('fresh' in next)) {
      setWrong(next.wrong);
      setSays(next.text ?? say('Some fields are not right yet.', '直すところがあります。'));
      return;
    }
    setWrong({});
    setBusy(button);
    const isKept = await kept.writeRows(next);
    setBusy(undefined);
    // The page says itself that it failed
    setSays('');
    if (!isKept) return;
    const nameOf = (id: string): string => tables.find((one) => one.id === id)?.title ?? '';
    const names = [...new Set(next.fresh.map(({ table }) => nameOf(table)))];
    if (next.put.length > 0) setSays(say('Changed.', '更新しました。'));
    else if (names.length > 0)
      setSays(say(`Saved in ${names.join(', ')}.`, `「${names.join('」「')}」に保存しました。`));
    else setSays(say('The flow is done.', 'フローが終わりました。'));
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
                  part={{ ...part, data: openedIn(part.data, open, library) }}
                  library={library}
                  kept={kept}
                  user={user}
                  {...(hrefFor !== undefined && { hrefFor })}
                />
              </div>
            );
          const field = fieldOf(part);
          if (field === undefined)
            return (
              <Button
                {...(part === first && { tone: 'primary' })}
                busy={busy === part.id}
                onClick={() => void press(part.id, part.data)}
              >
                {part.text}
              </Button>
            );
          const said = saidOf(inRow, part.text);
          return open !== undefined && !mayChange(part) ? (
            <DataList
              items={[{ name: part.text, value: said?.text === '' ? '—' : (said?.text ?? '—') }]}
            />
          ) : (
            <Field
              field={field}
              title={part.text}
              value={said?.value ?? field.first}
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
