/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { plain, stepsOf, withSteps, type Step } from '@meguri-dev/core/internal';

import { ArrowUpIcon, TrashIcon } from '#icons';
import { Button, Choice, ToolButton } from '#najimu-ui';

import {
  aimOf,
  fieldsOf,
  isStepKind,
  kindOf,
  nameOf,
  STEP_KINDS,
  stepOf,
  withAim,
  withFields,
} from './actionSteps';
import { ChooseRow, ColorRow, NumberRow, TextRow } from './fields';
import type { PanelProps } from './formatParts';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type Set = (step: Step, group?: string) => void;
type StepProps = { step: Step; words: DiagramWords; set: Set };
const textIn = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';
const numberIn = (value: unknown, standard: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : standard;

/** What only some kinds have: a time, a color, an opacity, a key of the look. */
function DetailRows({ step, words, set }: StepProps) {
  const kind = kindOf(step);
  const fields = fieldsOf(step);
  const time = (value: number, change: (time: number) => Step) => (
    <NumberRow
      label={words.stepTime}
      value={value}
      min={0}
      max={60_000}
      step={100}
      unit="ms"
      onChange={(next) => set(change(next), 'time')}
    />
  );
  if (kind === 'wait')
    return time(numberIn(step['wait'], 0), (wait) => ({ ...step, wait: Math.max(1, wait) }));
  if (kind === 'fadeIn' || kind === 'fadeOut')
    return time(numberIn(fields['delay'], 400), (delay) => withFields(step, { delay }));
  if (kind === 'highlight')
    return (
      <>
        <ColorRow
          label={words.stepColor}
          value={textIn(fields['color']) || '#00ff00'}
          words={words}
          onChange={(color) => set(withFields(step, { color }), 'color')}
        />
        {time(numberIn(fields['duration'], 1000), (duration) => withFields(step, { duration }))}
      </>
    );
  if (kind === 'opacity') {
    const share = numberIn(fields['value'], 1);
    return (
      <NumberRow
        label={words.stepOpacity}
        value={Math.round(share > 1 ? share : share * 100)}
        min={0}
        max={100}
        unit="%"
        onChange={(percent) => set(withFields(step, { value: percent / 100 }), 'opacity')}
      />
    );
  }
  if (kind !== 'style') return null;
  return (
    <>
      <TextRow
        label={words.styleKey}
        value={textIn(fields['key'])}
        onChange={(key) => set(withFields(step, { key }), 'key')}
      />
      <TextRow
        mayBeEmpty
        label={words.styleValue}
        value={textIn(fields['value'])}
        onChange={(value) => set(withFields(step, { value }), 'value')}
      />
    </>
  );
}

type ActionRowsProps = PanelProps & {
  commands: Commands;
  link: string;
  /** What the list is called. Left out, it is one of a link. */
  label?: string;
  set: (link: string | undefined, group?: string) => void;
};
/** The steps of a link that does something in the drawing. What is not known here stays as it is. */
export function ActionRows({
  editor,
  commands,
  words,
  link,
  label = words.linkSteps,
  set,
}: ActionRowsProps) {
  const steps = stepsOf(link) ?? [];
  const setAll = (next: readonly Step[], group?: string): void =>
    set(next.length === 0 ? undefined : withSteps(link, next), group);
  const aims = [
    ['cells *', words.allThings] as const,
    ...commands.tags().map(({ name }) => [`tags ${name}`, words.thingsWithTag(name)] as const),
    ...editor.page().things.flatMap((thing) => {
      const text = thing.kind === 'layer' ? thing.name : (thing.name ?? plain(thing.text));
      const name = (text ?? '').replaceAll(/\s+/gu, ' ').trim();
      return thing.kind === 'layer' || name === '' ? [] : [[`cells ${thing.id}`, name] as const];
    }),
  ];
  return (
    <>
      <ol className={s['steps']} aria-label={label}>
        {steps.map((step, i) => {
          const kind = kindOf(step);
          const aim = aimOf(step) ?? '';
          const isKnown = aims.some(([value]) => value === aim);
          const setOne: Set = (next, group) => {
            setAll(
              steps.map((one, at) => (at === i ? next : one)),
              group === undefined ? undefined : `step ${String(i)} ${group}`,
            );
          };
          const hasAim =
            kind !== undefined && kind !== 'wait' && kind !== 'next' && kind !== 'previous';
          return (
            <li key={`${String(i)} ${kind ?? ''}`} className={s['step']}>
              <ChooseRow
                label={words.stepNumber(i + 1)}
                value={kind ?? ''}
                options={[
                  ...STEP_KINDS.map((name) => [name, words.stepKinds[name]] as const),
                  ...(kind === undefined ? [['', nameOf(step)] as const] : []),
                ]}
                onChange={(to) => {
                  if (isStepKind(to)) setOne(stepOf(to, step));
                }}
              />
              {hasAim ? (
                <ChooseRow
                  label={words.stepFor}
                  value={isKnown ? aim : ''}
                  options={[...aims, ...(isKnown ? [] : [['', words.severalThings] as const])]}
                  onChange={(to) => {
                    if (to !== '') setOne(withAim(step, to));
                  }}
                />
              ) : null}
              <DetailRows step={step} words={words} set={setOne} />
              {i === 0 || kind === 'wait' ? null : (
                <Choice
                  type="checkbox"
                  checked={step['immediate'] === true}
                  onChange={(on: boolean) => {
                    const { immediate: _before, ...rest } = step;
                    setOne(on ? { ...rest, immediate: true } : rest);
                  }}
                >
                  {words.withBefore}
                </Choice>
              )}
              <div className={s['tools']}>
                {i === 0 ? null : (
                  <ToolButton
                    icon={<ArrowUpIcon />}
                    label={words.stepUp(i + 1)}
                    onClick={() => {
                      const others = steps.filter((_, at) => at !== i);
                      setAll([...others.slice(0, i - 1), step, ...others.slice(i - 1)]);
                    }}
                  />
                )}
                <ToolButton
                  icon={<TrashIcon />}
                  label={words.removeStep(i + 1)}
                  onClick={() => setAll(steps.filter((_, at) => at !== i))}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <Button size="s" onClick={() => setAll([...steps, stepOf('highlight', steps.at(-1))])}>
        {words.addStep}
      </Button>
    </>
  );
}
