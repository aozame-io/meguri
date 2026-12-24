/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { useEffect, useRef } from '#jsx';
import { TextField } from '#soroe-ui';

import { valueOf, type FieldEvent } from './events';

import s from './panel.module.css';

type NameProps = { label: string; name: string; onChange: (name: string) => void };
/** An empty field changes nothing, and shows the name again when it is left. */
export function NameField({ label, name, onChange }: NameProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const fieldNow = (): HTMLInputElement | null => ref.current?.querySelector('input') ?? null;
  useEffect(() => {
    const field = fieldNow();
    if (field !== null && field !== field.ownerDocument.activeElement) field.value = name;
  }, [name]);
  return (
    <span ref={ref} className={s['style-name']}>
      <TextField
        aria-label={label}
        defaultValue={name}
        onInput={(event: FieldEvent) => {
          const typed = valueOf(event).trim();
          if (typed !== '') onChange(typed);
        }}
        onBlur={() => {
          const field = fieldNow();
          if (field !== null) field.value = name;
        }}
      />
    </span>
  );
}
