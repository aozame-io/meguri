/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A board: its form, always there to be filled in. */
import { Button, Notice } from '@najimu/ui/preact';
import { useState } from 'preact/hooks';

import { Entry, type EntryProps } from './entry';
import { say } from './words';

type Props = Omit<EntryProps, 'row' | 'onSent' | 'onClose'> & {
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
              <Button onClick={onFollow}>
                {entry.flow === undefined
                  ? say('See the data', 'データを見る')
                  : say('See how far it is', '進み具合を見る')}
              </Button>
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
