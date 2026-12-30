/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage, Stamp } from '@meguri-dev/core';
import {
  FILMS,
  isComposing,
  isScreen,
  NAMED_SCREEN,
  PICTURES,
  stampOf,
} from '@meguri-dev/core/internal';

import { ImageIcon, TypeIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Accordion, Heading, SearchField, Tool } from '#najimu-ui';

import { askFiles } from './askFiles';
import { dragIn } from './dragIn';
import {
  valueOf,
  type ClickEvent,
  type FieldEvent,
  type OnAdded,
  type PressEvent,
  type SearchKeyEvent,
} from './events';
import { HtmlButton } from './htmlPart';
import { IconSetList, Later, PartList } from './iconSetList';
import { areSetsFirst, goesBy, type OFFERED, partsFor, shapesFor } from './offered';
import { templatesFor, useOurs } from './ours';
import { FoundTemplates } from './ourTemplates';
import { OFTEN, SELDOM } from './seldom';
import { ShapeIcon } from './shapeIcon';
import { useIconSets } from './useIconSets';
import { useOpenKinds } from './useOpenKinds';
import { languageOf, type DiagramWords } from './words';

import s from './palette.module.css';

type OfferProps = {
  stage: () => Stage | undefined;
  words: DiagramWords;
  /** Shapes were put on the page by a press. */
  onAdded: OnAdded;
};
export type PaletteProps = OfferProps & {
  /** The shapes that are on the page. */
  used: readonly string[];
  /** Files were chosen to be put on the page as pictures. */
  onPictures: (files: readonly File[]) => void;
  /** Whether whole drawings to begin with are found as well. */
  hasTemplates: boolean;
};

function OfferedShape({ shape, stage, words, onAdded }: OfferProps & { shape: string }) {
  const name = words.shapeNames[shape] ?? shape;
  const made = (): Stamp => {
    const what = stampOf(shape, name);
    return stage()?.commands.colored(what) ?? what;
  };
  return (
    <Tool
      className={s['shape']}
      title={name}
      aria-label={name}
      onPointerDown={(event: PressEvent) => dragIn(event, { stage, what: made(), onAdded })}
      onClick={(event: ClickEvent) => {
        const what = made();
        if (event.altKey && stage()?.commands.addJoined(what) === true) {
          onAdded(event);
          return;
        }
        if (typeof what !== 'string' && isScreen(shape)) stage()?.commands.addScreen(what);
        else stage()?.commands.addToMiddle(what);
        onAdded(event);
        // A text is there to be written, and a small screen to get a name. In its field, an input method has the first letter too
        const [added] = stage()?.editor.selection() ?? [];
        if ((shape === 'text' || shape === NAMED_SCREEN) && event.detail > 0 && added !== undefined)
          stage()?.commands.type(added);
      }}
    >
      {shape === 'text' ? <TypeIcon /> : <ShapeIcon shape={shape} />}
    </Tool>
  );
}

function PictureButton({ words, onPictures }: Pick<PaletteProps, 'words' | 'onPictures'>) {
  return (
    <Tool
      className={s['shape']}
      title={words.picture}
      aria-label={words.picture}
      onClick={() =>
        askFiles({ accept: `${PICTURES},${FILMS}`, multiple: true, onFiles: onPictures })
      }
    >
      <ImageIcon />
    </Tool>
  );
}

/** Enter adds the first of what was found, as a press on it does, and with Alt joined to the chosen shape. */
function addFirst(event: SearchKeyEvent, found: HTMLElement | null): void {
  if (event.key !== 'Enter' || isComposing(event)) return;
  const first = found?.querySelector('button');
  if (!first) return;
  event.preventDefault();
  first.dispatchEvent(new MouseEvent('click', { bubbles: true, altKey: event.altKey }));
  // The next name takes the place of this one
  if (event.currentTarget instanceof HTMLInputElement) event.currentTarget.select();
}

/** The shapes to put on the page: a press puts one in the middle, a drag puts one in its place. */
export function Palette({ stage, words, used, onAdded, onPictures, hasTemplates }: PaletteProps) {
  const [wanted, setWanted] = useState('');
  const offer = { stage, words, onAdded };
  const sets = useIconSets(words.offers?.iconSets, words.offers?.locale);
  const ref = useRef<HTMLDivElement>(null);
  const foundRef = useRef<HTMLDivElement>(null);
  const opensAtFirst = useOpenKinds(
    ref,
    [OFTEN, sets.all.map(({ set }) => [set.name] as const), SELDOM].flatMap((some) =>
      some.map(([name]) => name),
    ),
    words.offers,
  );
  const isFinding = wanted.trim() !== '';
  const ours = useOurs(isFinding && hasTemplates);
  const found = isFinding ? shapesFor(wanted, words) : undefined;
  const inSets = sets.all.map(({ set, parts }) => ({
    set,
    parts,
    shown: isFinding && typeof parts !== 'string' ? partsFor(wanted, parts) : [],
  }));
  const isReading = inSets.some(({ parts }) => parts === 'reading');
  const html = (
    <HtmlButton
      className={s['shape']}
      words={words}
      commands={() => stage()?.commands}
      onAdded={onAdded}
    />
  );
  const hasHtml = isFinding && goesBy(wanted, `${words.fromHtml} ${words.htmlFinds}`);
  const hasPicture = isFinding && goesBy(wanted, `${words.picture} ${words.pictureFinds}`);
  const locale = words.offers?.locale ?? 'en';
  const templates = isFinding ? templatesFor(wanted, ours, languageOf(locale)) : [];
  const now = stage();
  const hasNone =
    found?.length === 0 &&
    templates.length === 0 &&
    !hasPicture &&
    !hasHtml &&
    inSets.every(({ shown }) => shown.length === 0);
  const setsFirst = areSetsFirst(
    wanted,
    { found: found ?? [], parts: inSets.flatMap(({ shown }) => shown) },
    words,
  );
  const own =
    found === undefined || (found.length === 0 && !hasPicture && !hasHtml) ? null : (
      <div key="own" className={s['palette']}>
        {found.map((shape) => (
          <OfferedShape key={shape} shape={shape} {...offer} />
        ))}
        {hasPicture ? <PictureButton words={words} onPictures={onPictures} /> : null}
        {hasHtml ? html : null}
      </div>
    );
  const kindOf = ([kind, shapes]: (typeof OFFERED)[number]) => (
    <Later key={kind} title={words.shapeKinds[kind]} level={3} open={opensAtFirst(kind)}>
      {() => (
        <div className={s['kind']}>
          {shapes.map((shape) => (
            <OfferedShape key={shape} shape={shape} {...offer} />
          ))}
          {kind === 'general' ? (
            <>
              <PictureButton words={words} onPictures={onPictures} />
              {html}
            </>
          ) : null}
        </div>
      )}
    </Later>
  );
  const logos = inSets.map(({ set, parts, shown }) =>
    shown.length === 0 || typeof parts === 'string' ? null : (
      <section key={set.name} className={s['found']} aria-label={set.name}>
        <Heading level={3} className={s['title']}>
          {set.name}
        </Heading>
        <PartList shown={shown} parts={parts} {...offer} />
      </section>
    ),
  );
  return (
    <div>
      <div className={s['find']}>
        <SearchField
          aria-label={words.findShape}
          placeholder={words.findShape}
          onInput={(event: FieldEvent) => {
            setWanted(valueOf(event));
            sets.all.forEach(({ set }) => sets.read(set));
          }}
          onKeyDown={(event: SearchKeyEvent) => addFirst(event, foundRef.current)}
        />
      </div>
      <p className={s['nothing']} role="status">
        {hasNone ? (isReading ? words.readingSet : words.noShape) : ''}
      </p>
      <div ref={foundRef}>{setsFirst ? [logos, own] : [own, logos]}</div>
      {now === undefined ? null : (
        <FoundTemplates found={templates} stage={now} words={words} locale={locale} />
      )}
      {used.length === 0 ? null : (
        <div className={s['kinds']} hidden={isFinding}>
          <Accordion>
            <Later title={words.usedHere} level={3}>
              {() => (
                <div className={s['kind']}>
                  {used.map((shape) => (
                    <OfferedShape key={shape} shape={shape} {...offer} />
                  ))}
                </div>
              )}
            </Later>
          </Accordion>
        </div>
      )}
      {/* It stays, so that what was open in it still is after a search */}
      <div ref={ref} className={s['kinds']} hidden={found !== undefined}>
        <Accordion>
          {OFTEN.map(kindOf)}
          {sets.all.map((one) => (
            <IconSetList
              key={one.set.name}
              {...one}
              {...offer}
              open={opensAtFirst(one.set.name)}
              onOpen={() => sets.read(one.set)}
            />
          ))}
        </Accordion>
        <Accordion>
          <Later
            title={words.otherKinds}
            level={3}
            open={SELDOM.some(([kind]) => opensAtFirst(kind))}
          >
            {() => (
              <div className={s['others']} data-kinds>
                <Accordion>{SELDOM.map(kindOf)}</Accordion>
              </div>
            )}
          </Later>
        </Accordion>
      </div>
    </div>
  );
}
