/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Motion, MotionKey, Shape, Stage } from '@meguri-dev/core';
import { clockOf, MOTION_WAYS, PASSAGE_EASES, type MotionWay } from '@meguri-dev/core/internal';

import { CloseIcon, PauseIcon, PlayIcon, TrashIcon } from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import { Choice, Muted, Slider, Tool, ToolButton } from '#najimu-ui';

import { calledOf } from './describe';
import type { FieldEvent, KeyEvent, PressEvent } from './events';
import { ChooseRow } from './fields';
import { saidKey, saidTime } from './motionValues';
import type { DiagramWords } from './words';

import s from './time.module.css';

type TimeProps = { stage: Stage; words: DiagramWords };
type Chosen = { id: string; way: MotionWay; at: number };

/** The arrow keys go this far, in milliseconds. */
const STEP = 50;
const partOf = (at: number, whole: number): string => `${String((at / whole) * 100)}%`;

type RowProps = TimeProps & {
  shape: Shape;
  motion: Motion;
  whole: number;
  chosen: Chosen | undefined;
  onChoose: (key: Chosen | undefined) => void;
};
/** One of the ways that a shape changes, with a button for each key on it. */
function WayRow({
  stage,
  words,
  shape,
  motion,
  whole,
  chosen,
  onChoose,
  way,
}: RowProps & { way: MotionWay }) {
  const { commands } = stage;
  const { id } = shape;
  const isChosen = ({ at }: MotionKey): boolean =>
    chosen?.id === id && chosen.way === way && chosen.at === at;
  const moveTo = ({ at }: MotionKey, wanted: number): number => {
    // As they are now: a drag goes on after the row was drawn again
    const keys = commands.moving().find((one) => one.id === id)?.motion?.keys[way] ?? [];
    // It stays between the ones beside it, so that they do not change places under the pointer
    const from = Math.max(0, ...keys.flatMap((key) => (key.at < at ? [key.at + 10] : [])));
    const till = Math.min(
      motion.length,
      ...keys.flatMap((key) => (key.at > at ? [key.at - 10] : [])),
    );
    const next = Math.round(Math.min(till, Math.max(from, wanted)) / 10) * 10;
    if (next === at) return at;
    commands.changeKey(id, way, at, { at: next });
    commands.showTime(next);
    onChoose({ id, way, at: next });
    return next;
  };
  /** Follows the pointer from one key to where it is let go. */
  const drag = (key: MotionKey) => (event: PressEvent & FieldEvent) => {
    const button = event.currentTarget;
    const track = button instanceof HTMLElement ? button.parentElement : null;
    if (event.button !== 0 || track === null) return;
    const { left, width } = track.getBoundingClientRect();
    const page = track.ownerDocument;
    const stop = new AbortController();
    let [now, isMoved] = [key, false];
    page.addEventListener(
      'pointermove',
      ({ clientX }) => {
        isMoved ||= Math.abs(clientX - event.clientX) >= 3;
        if (width === 0 || !isMoved) return;
        now = { ...now, at: moveTo(now, ((clientX - left) / width) * whole) };
      },
      { signal: stop.signal },
    );
    ['pointerup', 'pointercancel'].forEach((name) => {
      page.addEventListener(name, () => stop.abort(), { signal: stop.signal });
    });
  };
  const press = (key: MotionKey) => (event: KeyEvent) => {
    const by = event.key === 'ArrowRight' ? STEP : event.key === 'ArrowLeft' ? -STEP : 0;
    if (by !== 0) moveTo(key, key.at + by);
    else if (event.key === 'Delete' || event.key === 'Backspace') {
      commands.removeKey(id, way, key.at);
      onChoose(undefined);
    } else return;
    event.preventDefault();
  };
  return (
    <div className={s['row']}>
      <span className={s['way']}>{words.motionWays[way]}</span>
      <div className={s['track']}>
        {motion.keys[way]?.map((key, i) => (
          // oxlint-disable-next-line react/forbid-elements -- a sign on the line of the time, and not a button to look at
          <button
            // By its place in the row, so that it keeps the focus while its time changes
            // oxlint-disable-next-line react/no-array-index-key -- see above
            key={i}
            type="button"
            className={s['key']}
            style={{ insetInlineStart: partOf(key.at, whole) }}
            aria-label={saidKey(way, key, words)}
            aria-pressed={isChosen(key)}
            onClick={() => {
              onChoose({ id, way, at: key.at });
              commands.showTime(key.at);
            }}
            onPointerDown={drag(key)}
            onKeyDown={press(key)}
          />
        ))}
      </div>
    </div>
  );
}

/** A shape that moves: how long that takes, and with the shape chosen, its keys. */
function ShapeRows(props: RowProps) {
  const { stage, words, shape, motion, whole } = props;
  const { editor } = stage;
  const isOpen = editor.selection().includes(shape.id);
  return (
    <li className={s['shape']}>
      <div className={s['row']}>
        <Tool
          className={s['name']}
          active={isOpen}
          aria-expanded={isOpen}
          onClick={() => editor.select(isOpen ? [] : [shape.id])}
        >
          {calledOf(shape, words)}
        </Tool>
        <div className={s['track']} aria-hidden="true">
          <span className={s['bar']} style={{ inlineSize: partOf(motion.length, whole) }} />
        </div>
      </div>
      {isOpen
        ? MOTION_WAYS.flatMap((way) =>
            motion.keys[way] === undefined ? [] : [<WayRow key={way} {...props} way={way} />],
          )
        : null}
    </li>
  );
}

/** The time that is shown. By itself: while the drawing goes on only this is drawn again, and not all of the panels. */
function TimeSlider({ stage, words, whole }: TimeProps & { whole: number }) {
  const { editor, commands } = stage;
  const { time = 0, runs } = editor.state();
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(time);
  useEffect(() => {
    const view = ref.current?.ownerDocument.defaultView;
    let frame = 0;
    const show = (): void => {
      setShown(editor.state().time ?? 0);
      if (editor.state().runs && view) frame = view.requestAnimationFrame(show);
    };
    show();
    return () => view?.cancelAnimationFrame(frame);
  }, [editor, time, runs]);
  return (
    <span ref={ref} className={s['time']}>
      <Slider
        className={s['slider']}
        min={0}
        max={whole}
        step={10}
        aria-label={words.time}
        format={(at) => saidTime(at, words)}
        value={shown > whole ? shown % whole : shown}
        onChange={(at) => commands.showTime(at)}
      />
    </span>
  );
}

/** The time that is shown, with the button that lets it go on. */
function TimeTools({ stage, words, whole }: TimeProps & { whole: number }) {
  const { editor, commands } = stage;
  const { runs, records } = editor.state();
  return (
    <>
      <ToolButton
        icon={runs ? <PauseIcon /> : <PlayIcon />}
        label={runs ? words.pauseMotions : words.playMotions}
        disabled={commands.moving().length === 0}
        onClick={() => {
          if (runs) commands.pauseMotions();
          else commands.playMotions();
        }}
      />
      <TimeSlider stage={stage} words={words} whole={whole} />
      <Choice
        type="checkbox"
        checked={records}
        onChange={(on: boolean) => commands.recordMotions(on)}
      >
        {words.recordMotions}
      </Choice>
    </>
  );
}

function Timeline({ stage, words }: TimeProps) {
  const { commands } = stage;
  const [chosen, setChosen] = useState<Chosen | undefined>(undefined);
  const moving = commands.moving();
  const whole = commands.motionLength();
  const motionOf = moving.find(({ id }) => id === chosen?.id)?.motion;
  const key =
    chosen && motionOf?.keys[chosen.way]?.find((one) => one.at === clockOf(motionOf, chosen.at));
  return (
    <section className={s['panel']} aria-label={words.timeline}>
      <div className={s['tools']}>
        <TimeTools stage={stage} words={words} whole={whole} />
        {chosen === undefined || key === undefined ? null : (
          <span className={s['chosen']}>
            <ChooseRow
              label={words.keyEase}
              value={key.ease ?? 'out'}
              options={PASSAGE_EASES.map((ease) => [ease, words.passageEases[ease]] as const)}
              onChange={(to) =>
                commands.changeKey(chosen.id, chosen.way, chosen.at, {
                  ease: PASSAGE_EASES.find((ease) => ease === to),
                })
              }
            />
            <ToolButton
              icon={<TrashIcon />}
              label={words.removeKey}
              onClick={() => {
                commands.removeKey(chosen.id, chosen.way, chosen.at);
                setChosen(undefined);
              }}
            />
          </span>
        )}
        <ToolButton
          icon={<CloseIcon />}
          label={words.closeTimes}
          className={s['close']}
          onClick={() => commands.showTime(undefined)}
        />
      </div>
      {moving.length === 0 ? (
        <Muted>{words.noMotions}</Muted>
      ) : (
        <ul className={s['shapes']}>
          {moving.map((shape) =>
            shape.motion === undefined ? null : (
              <ShapeRows
                key={shape.id}
                stage={stage}
                words={words}
                shape={shape}
                motion={shape.motion}
                whole={whole}
                chosen={chosen}
                onChoose={setChosen}
              />
            ),
          )}
        </ul>
      )}
    </section>
  );
}

/** The motions of the page along the time that they take, below the drawing, once they are asked for. */
export function TimePanel({ stage, words }: { stage: Stage | undefined; words: DiagramWords }) {
  const { fixed = true, time } = stage?.editor.state() ?? {};
  return stage === undefined || fixed || time === undefined ? null : (
    <Timeline stage={stage} words={words} />
  );
}
