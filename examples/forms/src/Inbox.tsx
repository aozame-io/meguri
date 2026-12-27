import { Badge, Button, Card } from '@najimu/ui/react';
import { DiagramView, formOf } from 'meguri/react';

import { wayOf } from './flow';
import type { Sent } from './kinds';
import { BACK, say } from './words';

const State = ({ waitsFor }: { waitsFor: string | undefined }) =>
  waitsFor === undefined ? (
    <Badge tone="success">{say('Approved', '承認済み')}</Badge>
  ) : (
    <Badge tone="warning">{say(`Waits for ${waitsFor}`, `${waitsFor}の承認待ち`)}</Badge>
  );
/** What tells it from the others of its kind: the first thing that was filled in. */
const aboutOf = ({ form, answers }: Sent): string =>
  formOf(form)
    .fields.map(({ id }) => answers[id] ?? '')
    .find((answer) => answer !== '') ?? '';

type OneProps = { one: Sent; onApprove: () => void; onClose: () => void };
function One({ one, onApprove, onClose }: OneProps) {
  const { states, waitsFor } = wayOf(one.flow, one.answers, one.approvals);
  return (
    <>
      <div className="row">
        <h2>{one.name}</h2>
        <span role="status">
          <State waitsFor={waitsFor} />
        </span>
      </div>
      <dl>
        {formOf(one.form).fields.map(({ id, text }) => (
          <div key={id}>
            <dt>{text}</dt>
            <dd>{one.answers[id] === '' ? '—' : one.answers[id]}</dd>
          </div>
        ))}
      </dl>
      <div className="row">
        <Button tone="primary" disabled={waitsFor === undefined} onClick={onApprove}>
          {waitsFor === undefined
            ? say('Approved', '承認済み')
            : say(`Approve as ${waitsFor}`, `${waitsFor}として承認する`)}
        </Button>
        <Button onClick={onClose}>{BACK}</Button>
      </div>
      <DiagramView
        label={say('How far the request is', '申請の進み具合')}
        diagram={one.flow}
        states={states}
      />
    </>
  );
}

type Props = {
  sent: readonly Sent[];
  open: string | undefined;
  onOpen: (id: string | undefined) => void;
  onApprove: (id: string) => void;
};
export function Inbox({ sent, open, onOpen, onApprove }: Props) {
  const one = sent.find(({ id }) => id === open);
  if (one !== undefined)
    return <One one={one} onApprove={() => onApprove(one.id)} onClose={() => onOpen(undefined)} />;
  if (sent.length === 0)
    return (
      <p>{say('Nothing was sent yet.', 'まだ申請はありません。「申請する」から送れます。')}</p>
    );
  return (
    <div className="cards">
      {sent.map((each) => (
        <Card
          key={each.id}
          title={each.name}
          level={2}
          actions={<State waitsFor={wayOf(each.flow, each.answers, each.approvals).waitsFor} />}
        >
          <p>{aboutOf(each)}</p>
          <Button onClick={() => onOpen(each.id)}>{say('Open', '開く')}</Button>
        </Card>
      ))}
    </div>
  );
}
