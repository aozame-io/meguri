/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Line, Passage } from '@meguri-dev/core';
import {
  isOneScreen,
  isPlayable,
  LONGEST_PASSAGE,
  PASSAGE_PLACES,
  PASSAGE_SIDES,
  PASSAGE_TIME,
  PASSAGES,
  patched,
  soundTime,
} from '@meguri-dev/core/internal';
import { saidBy, saying, valuedIn } from '@meguri-dev/core/later';

import { Choice, Heading } from '#najimu-ui';

import { CheckRows } from './checkRows';
import { EaseRows } from './easeRows';
import { ChooseRow, ColorRow, NumberRow, TextRow } from './fields';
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
      {as === 'fade' || as === 'morph' || as === 'swap' ? null : (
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
      <EaseRows
        label={words.passageEase}
        words={words}
        ease={ease}
        onChange={(to) => set({ ease: to === 'out' ? undefined : to }, 'passage ease')}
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

type SaysProps = {
  words: DiagramWords;
  line: Line;
  edit: (change: (line: Line) => Partial<Line>, group?: string) => void;
};
/** The text of the line in its two parts: what is done, and in which case it leads this way. */
function SaysRows({ words, line, edit }: SaysProps) {
  const { does, when } = saidBy(line.text);
  return (
    <>
      <TextRow
        label={words.saysDoes}
        value={does}
        mayBeEmpty
        onChange={(next) => edit((now) => ({ text: saying(now, { does: next }) }), 'says does')}
      />
      <TextRow
        label={words.saysWhen}
        value={when}
        mayBeEmpty
        onChange={(next) => edit((now) => ({ text: saying(now, { when: next }) }), 'says when')}
      />
    </>
  );
}

type PassageProps = SomeProps & { commands: Commands; line: Line };
/** What begins the move that a line is, and how the screen comes that it leads to, while the screens are tried. */
export function PassagePart({ editor, commands, words, ids, line }: PassageProps) {
  const [from, to] = [line.from.thing, line.to.thing];
  if (from === undefined || to === undefined) return null;
  const { passage, trigger, when } = line;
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
      <Heading level={3} className={s['title']}>
        {words.passage}
      </Heading>
      {isHere || ids.length > 1 ? null : <SaysRows words={words} line={line} edit={edit} />}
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
        <>
          <TriggerRows
            words={words}
            trigger={trigger}
            isFilm={editor.scene().placed.get(from)?.shape.film !== undefined}
            onChange={(next, group) => edit(() => ({ trigger: next }), group)}
          />
          {/* Until there are values to compare, the words above are all that a line needs */}
          {when === undefined && valuedIn(commands.styles()).length === 0 ? null : (
            <CheckRows
              styles={commands.styles()}
              words={words}
              check={when}
              onChange={(next, group) => edit(() => ({ when: next }), group)}
            />
          )}
        </>
      )}
    </section>
  );
}
