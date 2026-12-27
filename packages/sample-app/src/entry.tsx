/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The form of a table, to fill in a new row or to change one. */
import { Button, Notice } from '@najimu/ui/preact';
import { FormFields, workflowOf, type Diagram } from 'meguri/preact';
import { useMemo, useState } from 'preact/hooks';

import { Field } from './field';
import { rulesOfFlow } from './flow';
import { askedIn, rulesOfForm } from './form';
import type { Draft, Row, Values } from './store';
import { askedOf, firstValues, type Library, type Table } from './tables';
import { BACK, say } from './words';

type Props = {
  table: Table;
  form: Diagram;
  flow: Diagram;
  library: Library;
  /** The one to change. Left out, a new one. */
  row: Row | undefined;
  /** Says whether it was kept. */
  onSend: (draft: Draft) => Promise<boolean>;
  onClose: () => void;
};
export function Entry({ table, form, flow, library, row, onSend, onClose }: Props) {
  const [wrong, setWrong] = useState<Values>({});
  const [isBusy, setIsBusy] = useState(false);
  const start = useMemo(() => row?.values ?? firstValues(table), [row, table]);
  const asked = askedIn(form, table);
  const columns = new Map(askedOf(table).map((field) => [field.id, field]));
  const way = workflowOf(flow);
  const [inForm] = rulesOfForm(table).check?.(workflowOf(form)) ?? [];
  const [inFlow] = rulesOfFlow(table).check?.(way) ?? [];
  const problem = inForm ?? inFlow;
  if (problem !== undefined)
    return (
      <Notice
        tone="warning"
        title={
          inForm === undefined
            ? say('The workflow is not ready yet', 'ワークフローがまだできていません')
            : say('The form is not ready yet', 'フォームがまだできていません')
        }
        actions={<Button onClick={onClose}>{BACK}</Button>}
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
    const isKept = await onSend({ values, way, approvals: 0, isReturned: false });
    setIsBusy(false);
    if (isKept) onClose();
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
      <h2>
        {row === undefined
          ? say(`New: ${table.title}`, `${table.title}を入力`)
          : say(`Change: ${table.title}`, `${table.title}を直す`)}
      </h2>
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
        <Button onClick={onClose}>{BACK}</Button>
      </div>
    </form>
  );
}
