/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { DiagramError, type Commands, type Stage } from '@meguri-dev/core';
import { leftOutOf } from '@meguri-dev/core/internal';

import { useRef, useState, type ReactNode } from '#jsx';
import { Button, Dialog, DialogActions, FormField, Heading, Muted, TextArea } from '#najimu-ui';

import { absentIn, othersIn } from './leftOut';
import { isBare } from './ours';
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
  take: (text: string) => void | Promise<void>;
  words: DiagramWords;
  /** Said of a text that cannot be read at all. */
  unknown?: string;
  /** What else can be said, below the field. */
  children?: ReactNode;
  /** Another number puts `text` in the field again, whatever was typed there. */
  turn?: number;
};

/** A window for a text, which says what it cannot read. */
export function TextWindow(props: TextWindowProps) {
  const { id, title, field: name, hint, text, action, take, words, turn = 0 } = props;
  const { unknown = words.unknownText } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [wrong, setWrong] = useState('');
  const apply = async (): Promise<void> => {
    const field = ref.current?.querySelector('textarea');
    const dialog = ref.current?.closest('dialog');
    if (field === null || field === undefined) return;
    try {
      await take(field.value);
    } catch (error) {
      if (!(error instanceof DiagramError)) throw error;
      setWrong(error.line === undefined ? unknown : words.unreadLine(error.line));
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
        {props.children}
      </div>
      <DialogActions>
        <Button closes={id}>{words.cancel}</Button>
        <Button
          emphasis="strong"
          onClick={() => {
            void apply();
          }}
        >
          {action}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export type FromTextProps = {
  /** What the item of the menu names to open it. */
  id: string;
  stage: Stage;
  words: DiagramWords;
};
/** What SQL says that did not come into the drawing. Nothing where all of it did. */
function LeftOut({ text, words }: { text: string; words: DiagramWords }) {
  const [absent, others] = [absentIn(text), othersIn(text)];
  return (
    <>
      {absent.length === 0 ? null : <Muted>{words.noTables(absent.join(', '))}</Muted>}
      {others.length === 0 ? null : <Muted>{words.leftOut(others.join(', '))}</Muted>}
    </>
  );
}

/** The window that puts the shapes and lines of a text on the page. */
export function FromText({ id, stage, words }: FromTextProps) {
  const { editor, commands } = stage;
  const [last, setLast] = useState('');
  const [isLeft, setIsLeft] = useState(false);
  const title = words.fromText;
  return (
    <>
      <TextWindow
        id={id}
        title={title}
        hint={words.fromTextHint}
        text=""
        action={words.insert}
        unknown={words.unknownText}
        take={(text) => {
          const [before, wasBare] = [editor.diagram(), isBare(stage)];
          commands.tell(text);
          if (editor.diagram() === before) throw new DiagramError('nothing of it may come here');
          const isPartly = leftOutOf(text).length > 0;
          // What did not come in is told in the panel of the chosen drawing
          if (wasBare && !isPartly) editor.select([]);
          commands.fit();
          setLast(text);
          setIsLeft(isPartly);
        }}
        words={words}
      />
      <Dialog open={isLeft} title={title} onClose={() => setIsLeft(false)}>
        <LeftOut text={last} words={words} />
        <DialogActions>
          <Button emphasis="strong" onClick={() => setIsLeft(false)}>
            {words.close}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

type ToldPartProps = { commands: Commands; words: DiagramWords; onText: () => void };
/** The way back to the text that the chosen things were made of. */
export function ToldPart({ commands, words, onText }: ToldPartProps) {
  const text = commands.told()?.told?.text;
  if (text === undefined) return null;
  return (
    <section className={p['part']} aria-label={words.madeOfText}>
      <Heading level={3} className={p['title']}>
        {words.madeOfText}
      </Heading>
      <Button onClick={onText}>{words.editItsText}</Button>
      <LeftOut text={text} words={words} />
    </section>
  );
}
