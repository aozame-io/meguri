/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Look, Shape } from '@meguri-dev/core';
import {
  canPaint,
  EFFECT_KINDS,
  EFFECTS,
  hasColor,
  MIXES,
  MOST_EFFECTS,
  MOST_SHADE,
  patched,
  soundEffects,
  soundPaints,
  type Effect,
} from '@meguri-dev/core/internal';

import { PlusIcon } from '#icons';
import { Choice, Heading, ToolButton } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';
import { restIf } from './rest';
import { StackTools } from './stackTools';

import s from './panel.module.css';

/** Nothing behind a shape is seen while its fill hides all of it: then half of its color stays. */
const seenThrough = ({ fill, gradient, paints = [] }: Look): Partial<Look> =>
  fill === undefined || gradient !== undefined
    ? {}
    : {
        fill: undefined,
        paints: soundPaints([
          { as: 'color', stops: [{ at: 0, color: fill, opacity: 0.4 }] },
          ...paints,
        ]),
      };

type EffectRowsProps = Pick<SomeProps, 'words'> & {
  effect: Effect;
  onChange: (change: Partial<Effect>) => void;
};
function EffectRows({ words, effect, onChange }: EffectRowsProps) {
  const { as, color, opacity, x, y, blur, spread } = effect;
  const blurRow = (
    <NumberRow
      label={words.effectBlur}
      value={blur}
      min={0}
      max={MOST_SHADE}
      onChange={(next) => onChange({ blur: next })}
    />
  );
  const angleRow = (
    <NumberRow
      label={words.effectAngle}
      value={effect.angle ?? 180}
      min={-360}
      max={360}
      step={15}
      unit="°"
      onChange={(angle) => onChange({ angle })}
    />
  );
  if (as === 'texture')
    return (
      <div className={s['pairs']}>
        <NumberRow
          label={words.effectRough}
          value={blur}
          min={0}
          max={MOST_SHADE}
          step={0.5}
          onChange={(next) => onChange({ blur: next })}
        />
        <NumberRow
          label={words.effectGrain}
          value={spread}
          min={0.5}
          max={MOST_SHADE}
          step={0.5}
          onChange={(next) => onChange({ spread: next })}
        />
      </div>
    );
  if (as === 'glass')
    return (
      <>
        {blurRow}
        <NumberRow
          label={words.effectBend}
          value={(effect.bend ?? 0) * 100}
          min={0}
          max={100}
          step={5}
          unit="%"
          onChange={(percent) => onChange({ bend: percent / 100 })}
        />
        <NumberRow
          label={words.effectDepth}
          value={effect.depth ?? 0}
          min={0}
          max={MOST_SHADE}
          onChange={(depth) => onChange({ depth })}
        />
        <NumberRow
          label={words.effectLight}
          value={opacity * 100}
          min={0}
          max={100}
          step={5}
          unit="%"
          onChange={(percent) => onChange({ opacity: percent / 100 })}
        />
        {angleRow}
      </>
    );
  if (as === 'blur' || as === 'backdrop')
    return (
      <>
        {blurRow}
        <Choice
          type="checkbox"
          checked={effect.until !== undefined}
          onChange={(on: boolean) => onChange({ until: on ? 0 : undefined })}
        >
          {words.effectGrows}
        </Choice>
        {effect.until === undefined ? null : (
          <>
            <NumberRow
              label={words.effectUntil}
              value={effect.until}
              min={0}
              max={MOST_SHADE}
              onChange={(until) => onChange({ until })}
            />
            {angleRow}
          </>
        )}
      </>
    );
  return (
    <>
      <ColorRow
        label={words.shadowColor}
        value={color}
        words={words}
        onChange={(next) => onChange({ color: next ?? color })}
      />
      <NumberRow
        label={words.shadowOpacity}
        value={opacity * 100}
        min={0}
        max={100}
        step={5}
        unit="%"
        onChange={(percent) => onChange({ opacity: percent / 100 })}
      />
      <div className={s['pairs']}>
        <NumberRow
          label={words.shadowX}
          value={x}
          min={-MOST_SHADE}
          max={MOST_SHADE}
          onChange={(next) => onChange({ x: next })}
        />
        <NumberRow
          label={words.shadowY}
          value={y}
          min={-MOST_SHADE}
          max={MOST_SHADE}
          onChange={(next) => onChange({ y: next })}
        />
        {blurRow}
        <NumberRow
          label={words.effectSpread}
          value={spread}
          min={-MOST_SHADE}
          max={MOST_SHADE}
          onChange={(next) => onChange({ spread: next })}
        />
      </div>
    </>
  );
}

/** More shadows, a blur, and how the colors of the chosen shapes mix with those below them. */
export function EffectsPart({
  editor,
  words,
  ids,
  look,
  shape,
}: SomeProps & { look: Look; shape: Shape }) {
  const { effects = [], mix = 'normal' } = look;
  // Without one plain form there is nothing that casts a shadow
  const kinds = canPaint(shape) ? EFFECT_KINDS : (['blur'] as const);
  const lookAs = (change: (now: Look) => Partial<Look>, group?: string): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) =>
          thing.kind === 'shape'
            ? { ...thing, look: { ...thing.look, ...change(thing.look) } }
            : thing,
        ),
      group === undefined ? {} : { group: `effect ${group}` },
    );
  };
  const set = (change: (now: readonly Effect[]) => readonly Effect[], group?: string): void =>
    lookAs((now) => ({ effects: soundEffects(change(now.effects ?? [])) }), group);
  const setOne = (i: number, change: (now: Effect) => Effect, group?: string): void =>
    set(
      (now) => now.map((effect, j) => (i === j ? change(effect) : effect)),
      group === undefined ? undefined : `${String(i)} ${group}`,
    );
  const { effectKinds, mixes } = words;
  return (
    <section
      className={s['part']}
      aria-label={words.effects}
      {...restIf(effects.length === 0 && mix === 'normal')}
    >
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.effects}
        </Heading>
        {effects.length >= MOST_EFFECTS ? null : (
          <ToolButton
            icon={<PlusIcon />}
            label={words.addEffect}
            onClick={() => set((now) => [EFFECTS[kinds[0]], ...now])}
          />
        )}
      </div>
      {effects.map((effect, i) => (
        <div
          key={words.effect(i + 1)}
          role="group"
          aria-label={words.effect(i + 1)}
          className={s['paint']}
        >
          <div className={s['layer']}>
            <ChooseRow
              label={words.effectKind}
              value={effect.as}
              options={kinds.map((kind) => [kind, effectKinds[kind]] as const)}
              onChange={(as) => {
                const turned = (now: Effect): Effect =>
                  // The others have too little in common
                  hasColor(now.as) && hasColor(as)
                    ? { ...now, as }
                    : { ...EFFECTS[as], ...(now.off && { off: now.off }) };
                lookAs((now) => ({
                  ...(as === 'backdrop' || as === 'glass' ? seenThrough(now) : {}),
                  effects: soundEffects(
                    (now.effects ?? []).map((one, j) => (i === j ? turned(one) : one)),
                  ),
                }));
              }}
            />
            <StackTools
              one={effect}
              at={i}
              top={0}
              labels={{
                hide: words.hideEffect(i + 1),
                up: words.raiseEffect(i + 1),
                remove: words.removeEffect(i + 1),
              }}
              onChange={set}
            />
          </div>
          <EffectRows
            words={words}
            effect={effect}
            onChange={(change) =>
              setOne(i, (now) => ({ ...now, ...change }), Object.keys(change).join('-'))
            }
          />
        </div>
      ))}
      <ChooseRow
        label={words.mix}
        value={mix}
        options={MIXES.map((one) => [one, mixes[one]] as const)}
        onChange={(next) => lookAs(() => ({ mix: next === 'normal' ? undefined : next }))}
      />
    </section>
  );
}
