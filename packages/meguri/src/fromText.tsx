/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { DiagramError, type Commands } from '@meguri-dev/core';

import { useId, useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, FormField, TextArea } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './diagram.module.css';
import p from './panel.module.css';

type TextWindowProps = {
  id: string;
  title: string;
  /** The name of the field. */
  field?: string;
  hint: string;
  /** What stands in the field at first. */
  text: string;
  /** What the button is called that takes the text. */
  action: string;
  /** Takes the text, or throws a `DiagramError`. */
  take: (text: string) => void;
  words: DiagramWords;
  /** Another number puts `text` in the field again, whatever was typed there. */
  turn?: number;
};

/** A window for a text, which says what it cannot read. */
export function TextWindow(props: TextWindowProps) {
  const { id, title, field: name, hint, text, action, take, words, turn = 0 } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [wrong, setWrong] = useState('');
  const apply = (): void => {
    const field = ref.current?.querySelector('textarea');
    const dialog = ref.current?.closest('dialog');
    if (field === null || field === undefined) return;
    try {
      take(field.value);
    } catch (error) {
      if (!(error instanceof DiagramError)) throw error;
      setWrong(error.line === undefined ? words.unknownText : words.unreadLine(error.line));
      field.focus();
      return;
    }
    setWrong('');
    field.value = text;
    dialog?.close();
  };
  return (
    <Dialog id={id} title={title} wide>
      <div ref={ref}>
        <FormField label={name ?? words.fromTextField} hint={hint} error={wrong}>
          {(control) => (
            <TextArea
              key={`${String(turn)} ${text}`}
              {...control}
              className={s['from-text']}
              code
              rows={14}
              defaultValue={text}
            />
          )}
        </FormField>
      </div>
      <DialogActions>
        <Button closes={id}>{words.cancel}</Button>
        <Button tone="primary" onClick={apply}>
          {action}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export type FromTextProps = {
  /** What the item of the menu names to open it. */
  id: string;
  commands: Commands;
  words: DiagramWords;
};
/** The window that puts the shapes and lines of a text on the page. */
export function FromText({ id, commands, words }: FromTextProps) {
  return (
    <TextWindow
      id={id}
      title={words.fromText}
      hint={words.fromTextHint}
      text=""
      action={words.insert}
      take={(text) => {
        commands.tell(text);
        commands.fit();
      }}
      words={words}
    />
  );
}

/** The way back to the text that the chosen things were made of. */
export function ToldPart({ commands, words }: Omit<FromTextProps, 'id'>) {
  const id = useId();
  const group = commands.told();
  if (group === undefined) return null;
  return (
    <section className={p['part']} aria-label={words.madeOfText}>
      <h3 className={p['title']}>{words.madeOfText}</h3>
      <Button opens={id}>{words.editItsText}</Button>
      <TextWindow
        key={group.id}
        id={id}
        title={words.editText}
        hint={words.editTextHint}
        text={group.told?.text ?? ''}
        action={words.applyText}
        take={(text) => {
          commands.retell(text);
          commands.show();
        }}
        words={words}
      />
    </section>
  );
}
