/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Standing } from '@meguri-dev/core';
import { isComposing } from '@meguri-dev/core/internal';

import { ChevronDownIcon } from '#icons';
import { useEffect, useRef } from '#jsx';
import { Button, Menu, MenuItem, TextArea } from '#najimu-ui';

import type { CommentWords } from './commentWords';
import type { KeyEvent } from './events';

import s from './comments.module.css';

type Send = (text: string, as?: Standing) => void;
export type WriteProps = {
  label: string;
  send: string;
  onSend: Send;
  /** Whether the focus goes into it as it appears. */
  begins?: boolean;
  /** What is in it at first. */
  text?: string;
  onCancel?: () => void;
  cancel?: string;
  /** With these, it can also be sent as a decision or an objection. The menu for it comes with the first letter. */
  otherwise?: Pick<CommentWords, 'sendOtherwise' | 'sendDecision' | 'sendObjection'>;
};
/** A field for a text with the button that sends it. */
export function Write({
  label,
  send,
  onSend,
  begins = false,
  text: first = '',
  onCancel,
  cancel,
  otherwise,
}: WriteProps) {
  const ref = useRef<HTMLDivElement>(null);
  const field = (): HTMLTextAreaElement | null => ref.current?.querySelector('textarea') ?? null;
  useEffect(() => {
    if (begins) field()?.focus();
  }, [begins]);
  const give = (as?: Standing): void => {
    const now = field();
    const text = now?.value.trim() ?? '';
    if (now === null) return;
    if (text === '') {
      now.focus();
      return;
    }
    now.value = '';
    if (as === undefined) onSend(text);
    else onSend(text, as);
  };
  return (
    <div ref={ref} className={s['write']}>
      <TextArea
        className={s['field']}
        aria-label={label}
        placeholder={label}
        rows={2}
        defaultValue={first}
        onKeyDown={(event: KeyEvent & { ctrlKey: boolean; metaKey: boolean }) => {
          if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || isComposing(event))
            return;
          event.preventDefault();
          give();
        }}
      />
      <div className={s['actions']}>
        <Button size="s" onClick={() => give()}>
          {send}
        </Button>
        {otherwise === undefined ? null : (
          <div className={s['otherwise']}>
            <Menu label={otherwise.sendOtherwise} icon={<ChevronDownIcon />}>
              <MenuItem title={otherwise.sendDecision} onClick={() => give('decision')} />
              <MenuItem title={otherwise.sendObjection} onClick={() => give('objection')} />
            </Menu>
          </div>
        )}
        {onCancel === undefined ? null : (
          <Button size="s" emphasis="quiet" onClick={onCancel}>
            {cancel}
          </Button>
        )}
      </div>
    </div>
  );
}
