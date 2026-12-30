/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  bounceEase,
  bounceOf,
  CURVE_REACH,
  curveEase,
  curveOf,
  type Ease,
  eased,
  NAMED_EASES,
} from '@meguri-dev/core/internal';

import { ChooseRow, NumberRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** What can be chosen beside the names that a file has. The last two are one's own. */
const MADE = ['back', 'backs', 'gentle', 'quick', 'bouncy', 'curve', 'bounce'] as const;
export type EaseChoice = (typeof MADE)[number];
const CHOICES = [...NAMED_EASES, ...MADE] as const;
type Choice = (typeof CHOICES)[number];
const READY: Readonly<Partial<Record<Choice, Ease>>> = {
  back: 'curve_0.36_0_0.66_-0.56',
  backs: 'curve_0.68_-0.6_0.32_1.6',
  gentle: 'bounce_0.2',
  quick: 'bounce_0.4',
  bouncy: 'bounce_0.75',
};

const choiceOf = (ease: Ease): Choice =>
  CHOICES.find((one) => one === ease || READY[one] === ease) ??
  (bounceOf(ease) === undefined ? 'curve' : 'bounce');
/** One's own begins where the last one was. */
function chosen(choice: Choice, now: Ease): Ease {
  if (choice === 'bounce') return bounceEase(bounceOf(now) ?? 0.5);
  const named = NAMED_EASES.find((one) => one === choice);
  return READY[choice] ?? named ?? curveEase(curveOf(now) ?? [0.3, 0, 0.2, 1]);
}

const [WIDE, HIGH, ROOM] = [180, 90, 30];
const STEPS = 60;
/** The way over the time, from the lower left to the upper right. It may go beyond both. */
function CurvePicture({ ease, label }: { ease: Ease; label: string }) {
  const points = Array.from({ length: STEPS + 1 }, (_, i) => {
    const share = i / STEPS;
    return `${String(share * WIDE)},${String(HIGH - eased(ease, share) * HIGH)}`;
  });
  return (
    <svg
      className={s['ease']}
      role="img"
      aria-label={label}
      viewBox={`-4 ${String(-ROOM)} ${String(WIDE + 8)} ${String(HIGH + 2 * ROOM)}`}
    >
      <path d={`M0 0H${String(WIDE)}M0 ${String(HIGH)}H${String(WIDE)}`} />
      <polyline points={points.join(' ')} />
    </svg>
  );
}

type EaseRowsProps = {
  label: string;
  words: DiagramWords;
  ease: Ease;
  onChange: (ease: Ease) => void;
};
/** How the speed goes: one that is ready, or a curve or a spring of one's own. */
export function EaseRows({ label, words, ease, onChange }: EaseRowsProps) {
  const isNamed = NAMED_EASES.some((one) => one === ease);
  const bounce = bounceOf(ease);
  const curve = isNamed ? undefined : curveOf(ease);
  const [least, most] = CURVE_REACH;
  return (
    <>
      <ChooseRow
        label={label}
        value={choiceOf(ease)}
        options={CHOICES.map((one) => [one, words.passageEases[one]] as const)}
        onChange={(to) => onChange(chosen(to, ease))}
      />
      {isNamed ? null : <CurvePicture ease={ease} label={words.easeCurve} />}
      {curve === undefined ? null : (
        <div className={s['pairs']}>
          {curve.map((value, i) => {
            const [point, axis] = [i < 2 ? 1 : 2, i % 2 === 0 ? 'x' : 'y'] as const;
            return (
              <NumberRow
                key={`${axis}${String(point)}`}
                label={words.easePoint(point, axis)}
                value={value}
                min={axis === 'x' ? 0 : least}
                max={axis === 'x' ? 1 : most}
                step={0.05}
                onChange={(to) => onChange(curveEase(curve.with(i, to)))}
              />
            );
          })}
        </div>
      )}
      {bounce === undefined ? null : (
        <NumberRow
          label={words.easeBounce}
          value={bounce * 100}
          min={0}
          max={100}
          step={5}
          unit="%"
          onChange={(percent) => onChange(bounceEase(percent / 100))}
        />
      )}
    </>
  );
}
