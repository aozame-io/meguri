/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Deed, Line, Passage, Shape } from '@meguri-dev/core';
import {
  isOneScreen,
  isOnScreen,
  isPlayable,
  LONGEST_PASSAGE,
  PASSAGE_EASES,
  PASSAGE_PLACES,
  PASSAGE_SIDES,
  PASSAGE_TIME,
  PASSAGES,
  patched,
  soundTime,
} from '@meguri-dev/core/internal';

import { Choice } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';
import { TriggerRows } from './triggerRows';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** Seen through, so that the screen behind stays to be seen: 40 of 100. */
const THIN = '66';
const DARK = '#000000';

type MotionProps = {
  words: DiagramWords;
  passage: Passage;
  set: (change: Partial<Passage>, group?: string) => void;
};
/** From where, how long and how fast. */
function MotionRows({ words, passage, set }: MotionProps) {
  const { as, side, time, ease = 'out', shade, keeps = false } = passage;
  const isOver = as === 'over';
  const places = isOver ? (['middle', ...PASSAGE_PLACES] as const) : PASSAGE_SIDES;
  return (
    <>
      {as === 'fade' || as === 'swap' ? null : (
        <ChooseRow
          label={isOver ? words.passageStands : words.passageFrom}
          value={side ?? (isOver ? 'middle' : 'right')}
          options={places.map((place) => [place, words.passageSides[place]] as const)}
          onChange={(to) => set({ side: PASSAGE_PLACES.find((place) => place === to) })}
        />
      )}
      <NumberRow
        label={words.passageTime}
        value={time}
        min={0}
        max={LONGEST_PASSAGE}
        step={50}
        unit="ms"
        onChange={(next) => set({ time: soundTime(next) }, 'passage time')}
      />
      <ChooseRow
        label={words.passageEase}
        value={ease}
        options={PASSAGE_EASES.map((one) => [one, words.passageEases[one]] as const)}
        onChange={(to) => set({ ease: to === 'out' ? undefined : to })}
      />
      {isOver ? (
        <>
          <ColorRow
            label={words.passageShade}
            value={shade === 'none' ? undefined : (shade?.slice(0, 7) ?? DARK)}
            standard={DARK}
            words={words}
            onChange={(color) =>
              set(
                { shade: color === undefined ? 'none' : color === DARK ? undefined : color + THIN },
                'passage shade',
              )
            }
          />
          <Choice
            type="checkbox"
            checked={keeps}
            onChange={(on: boolean) => set({ keeps: on || undefined })}
          >
            {words.passageKeeps}
          </Choice>
        </>
      ) : null}
    </>
  );
}

/** What begins the move that a line is, and how the screen comes that it leads to, while the screens are tried. */
export function PassagePart({ editor, words, ids, line }: SomeProps & { line: Line }) {
  const [from, to] = [line.from.thing, line.to.thing];
  if (from === undefined || to === undefined) return null;
  const { passage, trigger } = line;
  if (
    passage === undefined &&
    trigger === undefined &&
    !isPlayable(editor.diagram(), editor.page())
  )
    return null;
  const edit = (change: (line: Line) => Partial<Line>, group?: string): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) =>
          thing.kind === 'line' ? { ...thing, ...change(thing) } : thing,
        ),
      group === undefined ? {} : { group },
    );
  };
  const set = (change: Partial<Passage>, group?: string): void => {
    edit(
      ({ passage: now = { as: 'fade', time: PASSAGE_TIME } }) => ({
        passage: { ...now, ...change },
      }),
      group,
    );
  };
  const isHere = isOneScreen(editor.scene(), from, to);
  const ways = PASSAGES.filter((as) => (as === 'scroll') === isHere);
  const now = ways.find((as) => as === passage?.as);
  return (
    <section className={s['part']} aria-label={words.passage}>
      <h3 className={s['title']}>{words.passage}</h3>
      <ChooseRow
        label={isHere ? words.passageHere : words.passageAs}
        value={now ?? 'none'}
        options={[
          ['none', isHere ? words.passageNothing : words.passages.none],
          ...ways.map((as) => [as, words.passages[as]] as const),
        ]}
        onChange={(way) => {
          const as = PASSAGES.find((one) => one === way);
          if (as === undefined) edit(() => ({ passage: undefined }));
          else
            edit(({ passage: { time = PASSAGE_TIME, ease } = { as, time: PASSAGE_TIME } }) => ({
              passage: { as, time, ...(ease === undefined ? {} : { ease }) },
            }));
        }}
      />
      {passage === undefined || now === undefined || now === 'scroll' ? null : (
        <MotionRows words={words} passage={passage} set={set} />
      )}
      {isHere && now === undefined ? null : (
        <TriggerRows
          words={words}
          trigger={trigger}
          onChange={(next, group) => edit(() => ({ trigger: next }), group)}
        />
      )}
    </section>
  );
}

/** What a shape on a screen does by itself while the screens are tried. */
export function DeedPart({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  const [deed] = shape.deeds ?? [];
  const isShown =
    deed !== undefined ||
    (isPlayable(editor.diagram(), editor.page()) && isOnScreen(editor.scene(), shape.id));
  if (!isShown) return null;
  const set = (next: Deed | undefined, group?: string): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) =>
          thing.kind === 'shape' ? { ...thing, deeds: next && [next] } : thing,
        ),
      group === undefined ? {} : { group },
    );
  };
  return (
    <section className={s['part']} aria-label={words.passage}>
      <h3 className={s['title']}>{words.passage}</h3>
      <Choice
        type="checkbox"
        checked={deed !== undefined}
        onChange={(on: boolean) => set(on ? { does: 'back' } : undefined)}
      >
        {words.goesBack}
      </Choice>
      {deed === undefined ? null : (
        <TriggerRows
          words={words}
          trigger={deed.trigger}
          onChange={(trigger, group) => set({ ...deed, trigger }, group)}
        />
      )}
    </section>
  );
}
