/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The form of a table, always there to be filled in. */
import { Button, Notice } from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { Entry } from './entry';
import type { Draft } from './store';
import type { Library, Table } from './tables';
import { say } from './words';

type Props = {
  table: Table;
  form: Diagram;
  flow: Diagram;
  library: Library;
  onSend: (draft: Draft) => Promise<boolean>;
  /** To where one sees how far it is. */
  onFollow: () => void;
};
export function Filling({ onFollow, ...entry }: Props) {
  /** How many were sent: after each the form is empty again. */
  const [sent, setSent] = useState(0);
  return (
    <>
      {/* It is there before something is sent, so that screen readers say it */}
      <div role="status">
        {sent > 0 && (
          <Notice
            tone="success"
            actions={
              <Button onClick={onFollow}>{say('See how far it is', '進み具合を見る')}</Button>
            }
          >
            {say('It was sent.', '送りました。')}
          </Notice>
        )}
      </div>
      <Entry key={sent} {...entry} row={undefined} onSent={() => setSent(sent + 1)} />
    </>
  );
}
