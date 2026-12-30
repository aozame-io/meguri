/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Trigger } from '@meguri-dev/core';
import {
  CUES,
  LONGEST_WAIT,
  pressOf,
  LONGEST_FILM,
  SHORTEST_WAIT,
  soundMoment,
  soundWait,
  triggerFor,
  type CueName,
} from '@meguri-dev/core/internal';
import { watchPads } from '@meguri-dev/core/later';

import { useEffect, useRef, useState } from '#jsx';
import { TextField } from '#najimu-ui';

import type { HeldKeyEvent } from './events';
import { ChooseRow, NumberRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type TriggerProps = {
  words: DiagramWords;
  /** `undefined` for a press. */
  trigger: Trigger | undefined;
  /** Whether it begins at a video. */
  isFilm: boolean;
  /** `group`: changes with the same one are one step to go back. */
  onChange: (trigger: Trigger | undefined, group?: string) => void;
};
const KINDS = ['press', ...CUES] as const;
const OF_FILMS = new Set<string | undefined>(['moment', 'end']);
/** With these one goes on to the next field, out of the window, or to another key. */
const PASSED = new Set(['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta', 'Process']);

type KeyRowProps = { label: string; value: string; onPress: (key: string) => void };
/** Takes the next key that is pressed in it, or the next button of a game controller. */
function KeyRow({ label, value, onPress }: KeyRowProps) {
  const [isIn, setIsIn] = useState(false);
  const pressRef = useRef(onPress);
  useEffect(() => {
    pressRef.current = onPress;
  });
  useEffect(
    () => (isIn ? watchPads(document.defaultView, (key) => pressRef.current(key)) : undefined),
    [isIn],
  );
  return (
    <label className={s['row']}>
      <span className={s['name']}>{label}</span>
      <TextField
        className={s['words']}
        readOnly
        value={value === ' ' ? 'Space' : value}
        onFocus={() => setIsIn(true)}
        onBlur={() => setIsIn(false)}
        onKeyDown={(event: HeldKeyEvent) => {
          if (PASSED.has(event.key)) return;
          event.preventDefault();
          onPress(pressOf(event));
        }}
      />
    </label>
  );
}

/** What begins a move or a deed while the screens are tried. */
export function TriggerRows({ words, trigger, isFilm, onChange }: TriggerProps) {
  const kinds = KINDS.filter((on) => isFilm || !OF_FILMS.has(on) || on === trigger?.on);
  return (
    <>
      <ChooseRow<CueName | 'press'>
        label={words.trigger}
        value={trigger?.on ?? 'press'}
        options={kinds.map((on) => [on, words.triggers[on]] as const)}
        onChange={(on) => onChange(on === 'press' ? undefined : triggerFor(on))}
      />
      {trigger?.on === 'key' ? (
        <KeyRow
          label={words.triggerKey}
          value={trigger.key}
          onPress={(key) => onChange({ on: 'key', key })}
        />
      ) : null}
      {trigger?.on === 'moment' ? (
        <NumberRow
          label={words.triggerMoment}
          value={trigger.time / 1000}
          min={0}
          max={LONGEST_FILM / 1000}
          step={0.1}
          unit="s"
          onChange={(time) => onChange({ on: 'moment', time: soundMoment(time * 1000) }, 'moment')}
        />
      ) : null}
      {trigger?.on === 'wait' ? (
        <NumberRow
          label={words.triggerWait}
          value={trigger.time}
          min={SHORTEST_WAIT}
          max={LONGEST_WAIT}
          step={100}
          unit="ms"
          onChange={(time) => onChange({ on: 'wait', time: soundWait(time) }, 'wait')}
        />
      ) : null}
    </>
  );
}
