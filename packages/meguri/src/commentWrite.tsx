/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { isComposing } from '@meguri-dev/core/internal';

import { useEffect, useRef } from '#jsx';
import { Button, TextArea } from '#najimu-ui';

import type { KeyEvent } from './events';

import s from './comments.module.css';

type Send = (text: string) => void;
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
}: WriteProps) {
  const ref = useRef<HTMLDivElement>(null);
  const field = (): HTMLTextAreaElement | null => ref.current?.querySelector('textarea') ?? null;
  useEffect(() => {
    if (begins) field()?.focus();
  }, [begins]);
  const give = (): void => {
    const now = field();
    const text = now?.value.trim() ?? '';
    if (now === null) return;
    if (text === '') {
      now.focus();
      return;
    }
    now.value = '';
    onSend(text);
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
        <Button size="s" onClick={give}>
          {send}
        </Button>
        {onCancel === undefined ? null : (
          <Button size="s" emphasis="quiet" onClick={onCancel}>
            {cancel}
          </Button>
        )}
      </div>
    </div>
  );
}
