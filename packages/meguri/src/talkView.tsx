/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { DiagramError, type Stage } from '@meguri-dev/core';
import { asNew, readDeck } from '@meguri-dev/core/later';

import { useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, FormField, TextArea } from '#najimu-ui';

import { TALK_WORDS } from './talkWords';
import { languageOf, type DiagramWords } from './words';

import s from './diagram.module.css';

export type TalkProps = { stage: Stage; words: DiagramWords; onClose: () => void };
/** The window for the text of a whole talk, of which the slides are made. */
export function View({ stage, words, onClose }: TalkProps) {
  const { editor, commands } = stage;
  const own = TALK_WORDS[languageOf(words.offers?.locale ?? 'en')];
  const ref = useRef<HTMLDivElement>(null);
  const [wrong, setWrong] = useState('');
  const make = async (): Promise<void> => {
    const field = ref.current?.querySelector('textarea');
    if (field === null || field === undefined) return;
    let missing: string | undefined;
    const find = (address: string): Promise<undefined> => {
      missing ??= address;
      return Promise.resolve(undefined);
    };
    const into = editor.diagram();
    try {
      const deck = await readDeck(field.value, {
        into,
        find,
        measure: editor.measure,
        names: words.themeColors,
      });
      commands.addSlides(asNew(deck), deck.styles);
    } catch (error) {
      if (!(error instanceof DiagramError)) throw error;
      setWrong(missing === undefined ? own.unreadSlides : own.noSuchPage(missing));
      field.focus();
      return;
    }
    onClose();
  };
  return (
    <Dialog open title={words.makeSlides} wide onClose={onClose}>
      <div ref={ref}>
        <FormField label={own.slidesText} hint={own.slidesTextHint} error={wrong}>
          {(control) => (
            <TextArea
              {...control}
              className={s['from-text']}
              code
              rows={18}
              defaultValue={own.sample}
            />
          )}
        </FormField>
      </div>
      <DialogActions>
        <Button onClick={onClose}>{words.cancel}</Button>
        <Button
          onClick={() => {
            commands.addSlide(words.slideName(1), 'cover');
            onClose();
          }}
        >
          {own.blankSlide}
        </Button>
        <Button
          emphasis="strong"
          onClick={() => {
            void make();
          }}
        >
          {words.makeSlides}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
