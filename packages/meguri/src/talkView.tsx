/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { DiagramError, type Stage } from '@meguri-dev/core';
import { asNew, readDeck } from '@meguri-dev/core/later';

import { useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, FormField, TextArea } from '#najimu-ui';

import { TALK_SAMPLES } from './talkSamples';
import { languageOf, type DiagramWords } from './words';

import s from './diagram.module.css';

export type TalkProps = { stage: Stage; words: DiagramWords; onClose: () => void };
/** The window for the text of a whole talk, of which the slides are made. */
export function View({ stage, words, onClose }: TalkProps) {
  const { editor, commands } = stage;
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
      setWrong(missing === undefined ? words.unreadSlides : words.noSuchPage(missing));
      field.focus();
      return;
    }
    onClose();
  };
  return (
    <Dialog open title={words.slidesFrom} wide onClose={onClose}>
      <div ref={ref}>
        <FormField label={words.slidesText} hint={words.slidesTextHint} error={wrong}>
          {(control) => (
            <TextArea
              {...control}
              className={s['from-text']}
              code
              rows={18}
              defaultValue={TALK_SAMPLES[languageOf(words.offers?.locale ?? 'en')]}
            />
          )}
        </FormField>
      </div>
      <DialogActions>
        <Button
          onClick={() => {
            commands.addSlide(words.slideName(1), 'cover');
            onClose();
          }}
        >
          {words.blankSlide}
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
