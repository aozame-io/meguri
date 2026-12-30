/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { useEffect, useRef } from '#jsx';
import { TextField } from '#najimu-ui';

import { valueOf, type FieldEvent, type KeyEvent } from './events';

import s from './outline.module.css';

type Bubbling = { stopPropagation: () => void };
export type EntryNameProps = {
  id: string;
  label: string;
  name: string;
  /** Gets the new name, or nothing when it stays as it is. `byKey` when the focus has to go back to the line. */
  onDone: (name: string | undefined, byKey: boolean) => void;
};
/** The field for the name of a line in the list. Enter or leaving it keeps what was typed, and Escape does not. */
export function EntryName({ id, label, name, onDone }: EntryNameProps) {
  const ref = useRef<HTMLSpanElement>(null);
  // Taking the field away blurs it: then it is over already
  const isOpenRef = useRef(true);
  useEffect(() => {
    const field = ref.current?.querySelector('input');
    if (!field) return;
    // Set here and not drawn, so that another drawing leaves what is typed
    field.value = name;
    field.focus();
    field.select();
  }, [name]);
  const done = (typed: string | undefined, byKey: boolean): void => {
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    onDone(typed === name ? undefined : typed, byKey);
  };
  return (
    <span ref={ref} className={s['naming']}>
      <TextField
        id={id}
        aria-label={label}
        // The list opens a line that is pressed, and goes to another one by its letters
        onClick={(event: Bubbling) => event.stopPropagation()}
        onKeyDown={(event: KeyEvent & Bubbling) => {
          event.stopPropagation();
          if (event.key === 'Enter') done(valueOf(event).trim(), true);
          if (event.key === 'Escape') done(undefined, true);
        }}
        onBlur={(event: FieldEvent) => done(valueOf(event).trim(), false)}
      />
    </span>
  );
}
