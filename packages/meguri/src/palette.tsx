/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import { FILMS, isScreen, PICTURES, stampOf } from '@meguri-dev/core/internal';

import { ImageIcon, TypeIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Accordion, Disclosure, SearchField, Tool } from '#najimu-ui';

import { dragIn } from './dragIn';
import {
  filesOf,
  valueOf,
  type ClickEvent,
  type FieldEvent,
  type OnAdded,
  type PressEvent,
} from './events';
import { OFFERED, shapesFor } from './offered';
import { ShapeIcon } from './shapeIcon';
import type { DiagramWords } from './words';

import s from './palette.module.css';

type OfferProps = {
  stage: () => Stage | undefined;
  words: DiagramWords;
  /** Shapes were put on the page by a press. */
  onAdded: OnAdded;
};
export type PaletteProps = OfferProps & {
  /** Files were chosen to be put on the page as pictures. */
  onPictures: (files: readonly File[]) => void;
};

function OfferedShape({ shape, stage, words, onAdded }: OfferProps & { shape: string }) {
  const name = words.shapeNames[shape] ?? shape;
  return (
    <Tool
      className={s['shape']}
      title={name}
      aria-label={name}
      onPointerDown={(event: PressEvent) => dragIn(event, stage, stampOf(shape, name))}
      onClick={(event: ClickEvent) => {
        const what = stampOf(shape, name);
        if (event.altKey && stage()?.commands.addJoined(what) === true) {
          onAdded(event);
          return;
        }
        if (typeof what !== 'string' && isScreen(shape)) stage()?.commands.addScreen(what);
        else stage()?.commands.addToMiddle(what);
        onAdded(event);
        // A text is there to be written. In its field, an input method has the first letter too
        const [added] = stage()?.editor.selection() ?? [];
        if (shape === 'text' && event.detail > 0 && added !== undefined)
          stage()?.commands.type(added);
      }}
    >
      {shape === 'text' ? <TypeIcon /> : <ShapeIcon shape={shape} />}
    </Tool>
  );
}

function PictureButton({ words, onPictures }: Pick<PaletteProps, 'words' | 'onPictures'>) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <Tool
        className={s['shape']}
        title={words.picture}
        aria-label={words.picture}
        onClick={() => fileRef.current?.click()}
      >
        <ImageIcon />
      </Tool>
      <input
        ref={fileRef}
        type="file"
        accept={`${PICTURES},${FILMS}`}
        multiple
        hidden
        onChange={(event: FieldEvent) => onPictures(filesOf(event))}
      />
    </>
  );
}

/** The shapes to put on the page: a press puts one in the middle, a mouse drags one to its place. */
export function Palette({ stage, words, onAdded, onPictures }: PaletteProps) {
  const [wanted, setWanted] = useState('');
  const offer = { stage, words, onAdded };
  const found = wanted.trim() === '' ? undefined : shapesFor(wanted, words);
  return (
    <div>
      <div className={s['find']}>
        <SearchField
          aria-label={words.findShape}
          placeholder={words.findShape}
          onInput={(event: FieldEvent) => setWanted(valueOf(event))}
        />
      </div>
      {found === undefined ? null : (
        <div className={s['palette']}>
          {found.map((shape) => (
            <OfferedShape key={shape} shape={shape} {...offer} />
          ))}
        </div>
      )}
      <p className={s['nothing']} role="status">
        {found?.length === 0 ? words.noShape : ''}
      </p>
      {found === undefined ? (
        <div className={s['kinds']}>
          <Accordion>
            {OFFERED.map(([kind, shapes]) => (
              <Disclosure
                key={kind}
                title={words.shapeKinds[kind]}
                level={3}
                open={kind === 'general'}
              >
                <div className={s['kind']}>
                  {shapes.map((shape) => (
                    <OfferedShape key={shape} shape={shape} {...offer} />
                  ))}
                  {kind === 'general' ? (
                    <PictureButton words={words} onPictures={onPictures} />
                  ) : null}
                </div>
              </Disclosure>
            ))}
          </Accordion>
        </div>
      ) : null}
    </div>
  );
}
