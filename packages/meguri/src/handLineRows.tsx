/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  BRUSHES,
  FARTHEST,
  MOST_WIDTHS,
  WIDEST_PART,
  type Border,
} from '@meguri-dev/core/internal';

import { Button, Choice } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type Widths = NonNullable<Border['widths']>;
/** Widths to begin with: along the way, and in parts of the width of the line. */
const KINDS = {
  even: [],
  both: [
    [0, 0],
    [0.5, 1],
    [1, 0],
  ],
  start: [
    [0, 0],
    [1, 1],
  ],
  end: [
    [0, 1],
    [1, 0],
  ],
  ends: [
    [0, 1],
    [0.5, 0.2],
    [1, 1],
  ],
} as const satisfies Record<string, Widths>;
const NAMES = ['even', 'both', 'start', 'end', 'ends'] as const;
const isSame = (a: Widths, b: Widths): boolean => String(a) === String(b);
const WAVER = { far: 3, often: 24 };
const percent = (part: number): number => Math.round(part * 100);

/** With another place in the middle of the longest part that has none. */
function withOneMore(widths: Widths): Widths {
  const gaps = widths.slice(1).map(([at], i) => at - (widths[i]?.[0] ?? 0));
  const i = Math.max(0, gaps.indexOf(Math.max(...gaps)));
  const [before, after] = [widths[i] ?? [0, 1], widths[i + 1] ?? [1, 1]];
  return widths.toSpliced(i + 1, 0, [(before[0] + after[0]) / 2, (before[1] + after[1]) / 2]);
}

type HandLineRowsProps = {
  words: DiagramWords;
  border: Border;
  set: (next: Border, group?: string) => void;
  /** Whether the widths have handles on the drawing, and what the button for that does. Left out, there is none. */
  pull?: { isOn: boolean; onPull: () => void } | undefined;
};
/** What makes a line look drawn by a hand. */
export function HandLineRows({ words, border, set, pull }: HandLineRowsProps) {
  const { widths = [], brush, waver } = border;
  const kind = NAMES.find((name) => isSame(KINDS[name], widths)) ?? 'own';
  const change = (at: number, stop: Widths[number]): void =>
    set({ widths: widths.with(at, stop) }, `width ${String(at)}`);
  return (
    <>
      <ChooseRow
        label={words.lineBrush}
        value={brush ?? 'pen'}
        options={(['pen', ...BRUSHES] as const).map((name) => [name, words.lineBrushes[name]])}
        onChange={(to) => set({ brush: to === 'pen' ? undefined : to })}
      />
      <ChooseRow
        label={words.widths}
        value={kind}
        options={[...NAMES, ...(kind === 'own' ? (['own'] as const) : [])].map((name) => [
          name,
          words.widthKinds[name],
        ])}
        onChange={(to) => {
          if (to !== 'own') set({ widths: KINDS[to] });
        }}
      />
      {widths.map(([at, part], i) => (
        // oxlint-disable-next-line react/no-array-index-key -- they have no name but their place in the row
        <div key={i} className={s['pairs']}>
          <NumberRow
            label={words.widthPlace(i + 1)}
            value={percent(at)}
            min={i === 0 ? 0 : percent(widths[i - 1]?.[0] ?? 0)}
            max={percent(widths[i + 1]?.[0] ?? 1)}
            step={5}
            unit="%"
            onChange={(to) => change(i, [to / 100, part])}
          />
          <NumberRow
            label={words.widthThere(i + 1)}
            value={percent(part)}
            min={0}
            max={WIDEST_PART * 100}
            step={10}
            unit="%"
            onChange={(to) => change(i, [at, to / 100])}
          />
        </div>
      ))}
      {widths.length === 0 ? null : (
        <div className={s['tools']}>
          <Button
            size="s"
            disabled={widths.length >= MOST_WIDTHS}
            onClick={() => set({ widths: withOneMore(widths) })}
          >
            {words.addWidth}
          </Button>
          <Button
            size="s"
            disabled={widths.length < 3}
            onClick={() => set({ widths: widths.toSpliced(-2, 1) })}
          >
            {words.removeWidth}
          </Button>
          {pull === undefined ? null : (
            <Button size="s" aria-pressed={pull.isOn} onClick={pull.onPull}>
              {words.pullPaint}
            </Button>
          )}
        </div>
      )}
      <Choice
        type="checkbox"
        checked={waver !== undefined}
        onChange={(on: boolean) => set({ waver: on ? WAVER : undefined })}
      >
        {words.waver}
      </Choice>
      {waver === undefined ? null : (
        <>
          <NumberRow
            label={words.waverFar}
            value={waver.far}
            min={0.5}
            max={FARTHEST}
            step={0.5}
            unit="px"
            onChange={(far) => set({ waver: { ...waver, far } }, 'waver')}
          />
          <NumberRow
            label={words.waverOften}
            value={waver.often}
            min={2}
            max={1000}
            unit="px"
            onChange={(often) => set({ waver: { ...waver, often } }, 'waves')}
          />
        </>
      )}
    </>
  );
}
