/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** One row with all that it says, how far it is, and what can be done with it. */
import { Badge, Button, ConfirmDialog, Notice } from '@najimu/ui/preact';
import { DiagramView } from 'meguri/preact';
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';

import { drawn, numbersIn, progressOf, saysOf } from './flow';
import type { Draft, Row } from './store';
import { nameOf, valueOf, type Library, type Table } from './tables';
import { BACK, DELETE, say } from './words';

export function State({ row }: { row: Draft }) {
  if (row.isReturned) return <Badge tone="danger">{say('Sent back', '差し戻し')}</Badge>;
  const { waitsFor } = progressOf(row);
  return waitsFor === undefined ? (
    <Badge tone="success">{say('Done', '完了')}</Badge>
  ) : (
    <Badge tone="warning">{say(`Waits for ${waitsFor}`, `${waitsFor}の承認待ち`)}</Badge>
  );
}

type Props = {
  table: Table;
  row: Row;
  library: Library;
  onChange: (row: Row) => Promise<boolean>;
  onEdit: () => void;
  onRemove: () => void;
  onClose: () => void;
};
export function Opened({ table, row, library, onChange, onEdit, onRemove, onClose }: Props) {
  const [isBusy, setIsBusy] = useState(false);
  const { states, waitsFor } = progressOf(row);
  const way = useMemo(() => {
    const steps = row.way.steps.map((step) => ({
      ...step,
      text: saysOf(numbersIn(table), step.kind, step.data) ?? step.text,
    }));
    return drawn({ steps, lines: row.way.lines });
  }, [row.way, table]);
  const ref = useRef<HTMLDivElement>(null);
  // It was opened from further down a list
  useEffect(() => ref.current?.scrollIntoView({ block: 'nearest' }), []);
  const holders = library.holdersOf(table, row);
  const name = nameOf(table, row);
  const dialog = useId();
  const decide = async (change: Partial<Row>): Promise<void> => {
    setIsBusy(true);
    await onChange({ ...row, ...change });
    setIsBusy(false);
  };
  return (
    <>
      <div ref={ref} className="row">
        <h2>{name}</h2>
        <span role="status">
          <State row={row} />
        </span>
      </div>
      <dl className="said">
        {table.fields.map((field) => (
          <div key={field.id}>
            <dt>{field.title}</dt>
            <dd>{library.says(field, valueOf(row, field))}</dd>
          </div>
        ))}
      </dl>
      <div className="row">
        {waitsFor !== undefined && (
          <>
            <Button
              tone="primary"
              busy={isBusy}
              onClick={() => void decide({ approvals: row.approvals + 1 })}
            >
              {say(`Approve as ${waitsFor}`, `${waitsFor}として承認する`)}
            </Button>
            <Button busy={isBusy} onClick={() => void decide({ approvals: 0, isReturned: true })}>
              {say('Send back', '差し戻す')}
            </Button>
          </>
        )}
        {/* What somebody approved stays as it was then */}
        {row.approvals === 0 && <Button onClick={onEdit}>{say('Change', '直す')}</Button>}
        <Button disabled={holders.length > 0} opens={dialog}>
          {DELETE}
        </Button>
        <ConfirmDialog
          id={dialog}
          title={say(`Delete “${name}”?`, `「${name}」を削除しますか？`)}
          description={say('It cannot be undone.', '元に戻せません。')}
          confirmLabel={DELETE}
          tone="danger"
          onConfirm={onRemove}
        />
        <Button onClick={onClose}>{BACK}</Button>
      </div>
      {holders.length > 0 && (
        <Notice>
          {say(
            `It cannot be deleted while it is used in: ${holders.join(', ')}`,
            `「${holders.join('」「')}」で使われているので、削除できません。`,
          )}
        </Notice>
      )}
      <DiagramView label={say('How far it is', '進み具合')} diagram={way} states={states} />
    </>
  );
}
