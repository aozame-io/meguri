/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The form of a table, to fill in a new row or to change one. */
import { Button, Notice } from '@najimu/ui/preact';
import { FormFields, workflowOf, type Diagram } from 'meguri/preact';
import { useMemo, useState } from 'preact/hooks';

import { Field } from './field';
import { flowFrom, numbersIn, rulesOfFlow } from './flow';
import { askedIn, rulesOfForm } from './form';
import type { Draft, Row, Values } from './store';
import { askedOf, firstValues, type Library, type Table } from './tables';
import { BACK, say } from './words';

export type EntryProps = {
  /** What it is called. */
  title: string;
  table: Table;
  form: Diagram;
  /** The way of what is sent: its id with it, or neither where nobody approves. */
  flow: { readonly id: string; readonly drawing: Diagram } | undefined;
  /** The board that this is. */
  board: string | undefined;
  library: Library;
  /** The one to change. Left out, a new one. */
  row: Row | undefined;
  /** Says whether it was kept. */
  onSend: (draft: Draft) => Promise<boolean>;
  /** It was kept. */
  onSent: () => void;
  /** Leaves it as it was. Left out, there is nothing to go back to. */
  onClose?: () => void;
};
export function Entry({
  title,
  table,
  form,
  flow,
  board,
  library,
  row,
  onSend,
  onSent,
  onClose,
}: EntryProps) {
  const [wrong, setWrong] = useState<Values>({});
  const [isBusy, setIsBusy] = useState(false);
  const start = useMemo(() => row?.values ?? firstValues(table), [row, table]);
  const asked = askedIn(form, table);
  const columns = new Map(askedOf(table).map((field) => [field.id, field]));
  const way = workflowOf(flow?.drawing ?? flowFrom());
  const [inForm] = rulesOfForm(table).check?.(workflowOf(form)) ?? [];
  const [inFlow] = rulesOfFlow(numbersIn(table)).check?.(way) ?? [];
  const problem = inForm ?? inFlow;
  const back = onClose && <Button onClick={onClose}>{BACK}</Button>;
  if (problem !== undefined)
    return (
      <Notice
        tone="warning"
        title={
          inForm === undefined
            ? say('The flow is not ready yet', 'フローがまだできていません')
            : say('The board is not ready yet', 'ボードがまだできていません')
        }
        actions={back}
      >
        {problem.text}
      </Notice>
    );

  const send = async (element: HTMLFormElement): Promise<void> => {
    const data = new FormData(element);
    const said = asked.fields.map(({ kind }) => {
      const value = data.get(kind);
      const isYesNo = columns.get(kind)?.asks === 'yesNo';
      return [kind, typeof value === 'string' ? value : isYesNo ? 'false' : ''] as const;
    });
    // What the form does not ask for stays as it is
    const values = { ...start, ...Object.fromEntries(said) };
    const found = library.wrongIn(table, values, row?.id);
    setWrong(found);
    if (Object.keys(found).length > 0) return;
    setIsBusy(true);
    const isKept = await onSend({
      values,
      way,
      approvals: 0,
      isReturned: false,
      ...(board !== undefined && { board }),
      ...(flow !== undefined && { flow: flow.id }),
    });
    setIsBusy(false);
    if (isKept) onSent();
  };
  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!isBusy) void send(event.currentTarget);
      }}
    >
      <h2>{row === undefined ? title : say(`Change: ${title}`, `${title}を直す`)}</h2>
      {Object.keys(wrong).length > 0 && (
        <Notice tone="danger" alert>
          {say('Some fields are not right yet.', '直すところがあります。')}
        </Notice>
      )}
      <FormFields form={asked}>
        {({ kind, text }) => {
          const field = columns.get(kind);
          return field === undefined ? null : (
            <Field
              field={field}
              title={text}
              value={start[kind] ?? ''}
              error={wrong[kind]}
              choices={library.choicesOf(field)}
            />
          );
        }}
      </FormFields>
      <div className="row">
        <Button type="submit" tone="primary" busy={isBusy}>
          {say('Send', '送る')}
        </Button>
        {back}
      </div>
    </form>
  );
}
