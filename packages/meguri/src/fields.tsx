/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Color } from '@meguri-dev/core';
import { colorOf } from '@meguri-dev/core/internal';

import { useEffect, useLayoutEffect, useRef, type ReactNode } from '#jsx';
import {
  Button,
  Choice,
  ColorPlane,
  ColorInput,
  ColorPopover,
  ColorSlider,
  ColorSwatches,
  Select,
  TextField,
} from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import { canPickColor, pickColor } from './screenColor';
import { swatchesOf } from './swatches';
import type { DiagramWords } from './words';

import s from './panel.module.css';

export type NumberRowProps = {
  label: string;
  /** Left out, the field is empty: what is chosen has more than one. */
  value: number | undefined;
  onChange: (value: number) => void;
  min?: number | undefined;
  max?: number | undefined;
  step?: number;
  unit?: string;
};

const shown = (value: number | undefined): string =>
  value === undefined ? '' : String(Math.round(value * 100) / 100);

/** A number with its name before it. What is typed counts at once; an empty field changes nothing. */
export function NumberRow({ label, value, onChange, min, max, step = 1, unit }: NumberRowProps) {
  const ref = useRef<HTMLInputElement>(null);
  /** What the typing has given since the field was entered: on the way to 0.8 it is 0, and the least there may be. */
  const givenRef = useRef<number[]>([]);
  // Set here and not drawn, so that a draw in between does not take away a half-typed number. Before the field can be typed in:
  // an effect that comes later puts the first value over the first digit
  useLayoutEffect(() => {
    const field = ref.current;
    if (field === null) return;
    const isActive = field === field.ownerDocument.activeElement;
    if (
      isActive &&
      (field.value === '' || (value !== undefined && givenRef.current.includes(value)))
    )
      return;
    // Empty is 0 as a number
    if (field.value === '' || Number(field.value) !== Number(shown(value)))
      field.value = shown(value);
  }, [value]);
  return (
    <label className={s['row']}>
      <span className={s['name']}>{label}</span>
      <TextField
        ref={ref}
        className={s['number']}
        type="number"
        after={unit}
        min={min}
        max={max}
        step={step}
        defaultValue={shown(value)}
        onInput={(event: FieldEvent) => {
          const typed = valueOf(event);
          const next = Number(typed);
          if (typed === '' || !Number.isFinite(next)) return;
          const sound = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next));
          givenRef.current = [...givenRef.current, sound];
          onChange(sound);
        }}
        onBlur={() => {
          givenRef.current = [];
          const field = ref.current;
          if (field !== null) field.value = shown(value);
        }}
      />
    </label>
  );
}

export type TextRowProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Whether nothing is a value too. */
  mayBeEmpty?: boolean;
  /** The id of a `datalist` with what is offered. */
  list?: string;
  /** Whether what it is called takes no more room than it needs. */
  isLong?: boolean;
};

/** A name with what it is called before it. An empty field changes nothing, unless it `mayBeEmpty`. */
export function TextRow({
  label,
  value,
  onChange,
  mayBeEmpty = false,
  list,
  isLong = false,
}: TextRowProps) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const field = ref.current;
    if (field !== null && field !== field.ownerDocument.activeElement) field.value = value;
  }, [value]);
  return (
    <label className={s['row']}>
      <span className={isLong ? undefined : s['name']}>{label}</span>
      <TextField
        ref={ref}
        className={s[isLong ? 'long' : 'words']}
        list={list}
        defaultValue={value}
        onInput={(event: FieldEvent) => {
          const typed = valueOf(event).trim();
          if (typed !== '' || mayBeEmpty) onChange(typed);
        }}
        onBlur={() => {
          const field = ref.current;
          if (field !== null) field.value = value;
        }}
      />
    </label>
  );
}

type ColorWords = Pick<DiagramWords, 'colorNames' | 'swatches' | 'pickColor'>;
export type ColorChooserProps = {
  label: string;
  value: string;
  onChange: (value: Color) => void;
  words: ColorWords;
  /** What stands below the colors. */
  more?: ReactNode;
};

/** A button with a color, that opens what it is chosen with: its code first, to type or paste one. */
export function ColorChooser(props: ColorChooserProps) {
  const { label, value, onChange, words, more } = props;
  const take = (typed: string | undefined): void => {
    const color = colorOf(typed);
    if (color !== undefined) onChange(color);
  };
  const pick = async (): Promise<void> => {
    take(await pickColor());
  };
  return (
    <ColorPopover label={label} value={value} align="end" onChange={take}>
      <ColorInput />
      <ColorPlane />
      <ColorSlider channel="hue" />
      <ColorSwatches label={words.swatches} swatches={swatchesOf(words)} />
      {canPickColor() ? (
        <Button
          size="s"
          onClick={() => {
            void pick();
          }}
        >
          {words.pickColor}
        </Button>
      ) : null}
      {more}
    </ColorPopover>
  );
}

export type ColorRowProps = {
  label: string;
  /** Nothing is no color at all, where that is allowed. */
  value: string | undefined;
  /** What it becomes when it is switched on. Left out, there is always a color. */
  standard?: Color;
  onChange: (value: Color | undefined) => void;
  words: ColorWords;
  /** What the color is called, where it goes by a name. */
  called?: string | undefined;
  more?: ReactNode;
};

/** A color, with a check mark before it where there may be none. */
export function ColorRow(props: ColorRowProps) {
  const { label, value, standard, onChange, words, called, more } = props;
  return (
    <div className={s['row']}>
      {standard === undefined ? (
        <span className={s['name']}>{label}</span>
      ) : (
        <span className={s['name']}>
          <Choice
            type="checkbox"
            checked={value !== undefined}
            onChange={(on: boolean) => onChange(on ? standard : undefined)}
          >
            {label}
          </Choice>
        </span>
      )}
      {called === undefined || value === undefined ? null : (
        <span className={s['called']} title={called}>
          {called}
        </span>
      )}
      {value === undefined ? null : <ColorChooser {...{ label, value, onChange, words, more }} />}
    </div>
  );
}

export type ChooseRowProps<Value extends string> = {
  label: string;
  value: Value;
  options: readonly (readonly [value: Value, title: string])[];
  onChange: (value: Value) => void;
};

/** One of a few, with its name before it. */
export function ChooseRow<Value extends string>(props: ChooseRowProps<Value>) {
  const { label, value, options, onChange } = props;
  const choose = (event: FieldEvent): void => {
    const option = options.find(([name]) => name === valueOf(event));
    if (option !== undefined) onChange(option[0]);
  };
  return (
    <label className={s['row']}>
      <span className={s['name']}>{label}</span>
      <span className={s['choose']}>
        <Select value={value} onChange={choose}>
          {options.map(([name, title]) => (
            <option key={name} value={name}>
              {title}
            </option>
          ))}
        </Select>
      </span>
    </label>
  );
}
