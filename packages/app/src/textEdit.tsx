/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { TextArea } from '@najimu/ui/preact';

import { useLayoutEffect, useRef } from '#jsx';

import s from './files.module.css';

type TextEditProps = { label: string; text: string; onType: (text: string) => void };
/** A text that can be changed. The field keeps what is typed itself, with all that can be undone. */
export function TextEdit({ label, text, onType }: TextEditProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Before the next key: what is typed since would be lost
  useLayoutEffect(() => {
    const field = ref.current?.querySelector('textarea');
    // It is new, or another program has changed the file
    if (field && field.value !== text) field.value = text;
  }, [text]);
  return (
    <div ref={ref} className={s['edit']}>
      <TextArea
        aria-label={label}
        code
        spellcheck={false}
        onInput={(event: { currentTarget: HTMLTextAreaElement }) =>
          onType(event.currentTarget.value)
        }
      />
    </div>
  );
}
