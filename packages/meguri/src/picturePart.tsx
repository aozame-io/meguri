/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor, Shape } from '@meguri-dev/core';
import { FILM_WAYS, NO_CROP, TONE_WAYS } from '@meguri-dev/core/internal';

import { Button, Choice, Heading, Muted } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import { Fold } from './fold';
import { EditHtml } from './htmlPart';
import type { DiagramWords } from './words';

import s from './panel.module.css';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

/** How the chosen video plays while the screens are tried. */
export function FilmPart({
  commands,
  words,
  shape: { film },
}: {
  commands: Commands;
  words: DiagramWords;
  shape: Shape;
}) {
  if (film === undefined) return null;
  return (
    <section className={s['part']} aria-label={words.inFilm}>
      <Heading level={3} className={s['title']}>
        {words.inFilm}
      </Heading>
      {FILM_WAYS.map((way) => (
        <Choice
          key={way}
          type="checkbox"
          checked={film[way] === true}
          onChange={(on: boolean) => commands.playFilm({ [way]: on })}
        >
          {words.filmWays[way]}
        </Choice>
      ))}
      <Button size="s" onClick={() => commands.stillFilm()}>
        {words.stillFilm}
      </Button>
    </section>
  );
}

/** How the chosen picture lies in its shape, and what is cut off. */
export function PicturePart({
  editor,
  commands,
  words,
  shape,
}: {
  editor: Editor;
  commands: Commands;
  words: DiagramWords;
  shape: Shape;
}) {
  const { shows } = shape;
  if (shows !== undefined)
    return (
      <section className={s['part']} aria-label={words.shownPage}>
        <Heading level={3} className={s['title']}>
          {words.shownPage}
        </Heading>
        <Muted>{words.shownPageHint}</Muted>
        <Button size="s" onClick={() => commands.openPage(shows)}>
          {words.openShownPage}
        </Button>
      </section>
    );
  if (shape.image === undefined) return null;
  const { crop = NO_CROP, fit } = shape;
  const { whole, cover, stretch } = words.fits;
  const isCropping = commands.cropped() !== undefined;
  const isSvg = commands.canUnpack();
  return (
    <section className={s['part']} aria-label={words.inShape}>
      <Heading level={3} className={s['title']}>
        {words.inShape}
      </Heading>
      <EditHtml commands={commands} words={words} image={shape.image} />
      <ChooseRow
        label={words.pictureFit}
        value={fit ?? 'whole'}
        options={[
          ['whole', whole],
          ['cover', cover],
          ['stretch', stretch],
        ]}
        onChange={(to) => commands.fitPicture(to === 'cover' || to === 'stretch' ? to : undefined)}
      />
      {commands.canCrop() ? (
        <>
          <div className={s['tools']}>
            <Button
              size="s"
              onClick={() => {
                if (isCropping) commands.endCropping();
                else commands.crop();
              }}
            >
              {isCropping ? words.endCropping : words.cropPicture}
            </Button>
            {shape.crop === undefined ? null : (
              <Button size="s" onClick={() => commands.cutOff(NO_CROP)}>
                {words.uncropPicture}
              </Button>
            )}
          </div>
          {SIDES.map((side) => (
            <NumberRow
              key={side}
              label={words.cutOff[side]}
              value={Math.round(crop[side] * 100)}
              min={0}
              max={99}
              unit="%"
              onChange={(percent) => commands.cutOff({ [side]: percent / 100 })}
            />
          ))}
        </>
      ) : null}
      <Fold editor={editor} title={words.tone} isSet={shape.tone !== undefined} level={4}>
        {TONE_WAYS.map((way) => (
          <NumberRow
            key={way}
            label={words.toneWays[way]}
            value={Math.round((shape.tone?.[way] ?? 0) * 100)}
            min={-100}
            max={100}
            step={5}
            unit="%"
            onChange={(percent) => commands.tonePicture({ [way]: percent / 100 })}
          />
        ))}
        {shape.tone === undefined ? null : (
          <Button size="s" onClick={() => commands.tonePicture(undefined)}>
            {words.untone}
          </Button>
        )}
      </Fold>
      {isSvg ? (
        <Button
          size="s"
          onClick={() => {
            void commands.unpack();
          }}
        >
          {words.unpackPicture}
        </Button>
      ) : null}
    </section>
  );
}
