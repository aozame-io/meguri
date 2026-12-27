/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A row of a table, to fill in or to change. */
import { Button } from '@najimu/ui/preact';
import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';

import { Field } from './field';
import type { Row, Values } from './store';
import { askedOf, firstValues, type Library, type Table } from './tables';
import { valuesIn } from './values';
import { BACK, say } from './words';

type Props = {
  table: Table;
  library: Library;
  /** The one to change. Left out, a new one. */
  row: Row | undefined;
  /** Says whether it was kept. */
  onSave: (values: Values) => Promise<boolean>;
  onClose: () => void;
  children?: ComponentChildren;
};
export function Entry({ table, library, row, onSave, onClose, children }: Props) {
  const [wrong, setWrong] = useState<Values>({});
  const [isBusy, setIsBusy] = useState(false);
  const start = useMemo(() => row?.values ?? firstValues(table), [row, table]);
  const fields = askedOf(table);
  const save = async (element: HTMLFormElement): Promise<void> => {
    const values = { ...start, ...valuesIn(element, fields) };
    const found = library.wrongIn(table, values, row?.id);
    setWrong(found);
    if (Object.keys(found).length > 0) return;
    setIsBusy(true);
    const isKept = await onSave(values);
    setIsBusy(false);
    if (isKept) onClose();
  };
  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!isBusy) void save(event.currentTarget);
      }}
    >
      {fields.map((field) => (
        <Field
          key={field.id}
          field={field}
          title={field.title}
          value={start[field.id] ?? ''}
          error={wrong[field.id]}
          choices={library.choicesOf(field)}
        />
      ))}
      <div className="row">
        <Button type="submit" tone="primary" busy={isBusy}>
          {say('Save', '保存')}
        </Button>
        {children}
        <Button onClick={onClose}>{BACK}</Button>
      </div>
    </form>
  );
}
