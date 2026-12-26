/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Trigger } from '@meguri-dev/core';
import {
  CUES,
  LONGEST_WAIT,
  SHORTEST_WAIT,
  soundWait,
  triggerFor,
  type CueName,
} from '@meguri-dev/core/internal';

import { TextField } from '#najimu-ui';

import type { KeyEvent } from './events';
import { ChooseRow, NumberRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type TriggerProps = {
  words: DiagramWords;
  /** `undefined` for a press. */
  trigger: Trigger | undefined;
  /** `group`: changes with the same one are one step to go back. */
  onChange: (trigger: Trigger | undefined, group?: string) => void;
};
const KINDS = ['press', ...CUES] as const;
/** With these one goes on to the next field, out of the window, or to another key. */
const PASSED = new Set(['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta', 'Process']);

/** What begins a move or a deed while the screens are tried. */
export function TriggerRows({ words, trigger, onChange }: TriggerProps) {
  return (
    <>
      <ChooseRow<CueName | 'press'>
        label={words.trigger}
        value={trigger?.on ?? 'press'}
        options={KINDS.map((on) => [on, words.triggers[on]] as const)}
        onChange={(on) => onChange(on === 'press' ? undefined : triggerFor(on))}
      />
      {trigger?.on === 'key' ? (
        <label className={s['row']}>
          <span className={s['name']}>{words.triggerKey}</span>
          <TextField
            className={s['words']}
            readOnly
            value={trigger.key === ' ' ? 'Space' : trigger.key}
            onKeyDown={(event: KeyEvent) => {
              if (PASSED.has(event.key)) return;
              event.preventDefault();
              onChange({ on: 'key', key: event.key });
            }}
          />
        </label>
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
