/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Look, Shape } from '@meguri-dev/core';
import {
  canPaint,
  EFFECT_KINDS,
  EFFECTS,
  MIXES,
  MOST_EFFECTS,
  MOST_SHADE,
  patched,
  soundEffects,
  type Effect,
} from '@meguri-dev/core/internal';

import { PlusIcon } from '#icons';
import { Heading, ToolButton } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';
import { StackTools } from './stackTools';

import s from './panel.module.css';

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
  if (as === 'blur') return blurRow;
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
    <section className={s['part']} aria-label={words.effects}>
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
              onChange={(as) =>
                setOne(i, (now) =>
                  // What a blur does not have comes from the start
                  now.as === 'blur' || as === 'blur'
                    ? { ...EFFECTS[as], ...(now.off && { off: now.off }) }
                    : { ...now, as },
                )
              }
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
