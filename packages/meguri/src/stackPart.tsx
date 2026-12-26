/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape, Sizing, Stack } from '@meguri-dev/core';
import {
  canStack,
  sizingsFor,
  withLimit,
  withSizing,
  withStack,
  withWay,
} from '@meguri-dev/core/internal';

import { useState } from '#jsx';
import { Choice } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const WAYS = ['row', 'column'] as const;
const ALIGNS = ['start', 'center', 'end'] as const;
const ALONG = [...ALIGNS, 'between'] as const;
const SIDES = ['width', 'height'] as const;

function StackRows({ editor, words, ids, stack }: SomeProps & { stack: Stack }) {
  const { padding } = stack;
  const set = (change: Partial<Stack>, group?: string): void => {
    editor.edit((page) => withStack(page, ids, change), group === undefined ? {} : { group });
  };
  return (
    <>
      <NumberRow
        label={words.gap}
        value={stack.gap}
        min={0}
        max={1000}
        onChange={(gap) => set({ gap }, 'gap')}
      />
      {stack.way === 'row' ? (
        <div className={s['checks']}>
          <Choice
            type="checkbox"
            checked={stack.wraps === true}
            onChange={(wraps: boolean) =>
              set(wraps ? { wraps } : { wraps: undefined, lineGap: undefined })
            }
          >
            {words.wrap}
          </Choice>
        </div>
      ) : null}
      {stack.way === 'row' && stack.wraps === true ? (
        <NumberRow
          label={words.lineGap}
          value={stack.lineGap ?? stack.gap}
          min={0}
          max={1000}
          onChange={(lineGap) => set({ lineGap }, 'lines')}
        />
      ) : null}
      <NumberRow
        label={words.paddingAcross}
        value={padding.left}
        min={0}
        max={1000}
        onChange={(side) => set({ padding: { ...padding, left: side, right: side } }, 'across')}
      />
      <NumberRow
        label={words.paddingDown}
        value={padding.top}
        min={0}
        max={1000}
        onChange={(side) => set({ padding: { ...padding, top: side, bottom: side } }, 'down')}
      />
      <ChooseRow
        label={words.stackAlign}
        value={stack.align}
        options={ALIGNS.map((to) => [to, words.stackAligns[to]] as const)}
        onChange={(to) => set({ align: ALIGNS.find((one) => one === to) ?? 'start' })}
      />
      <ChooseRow
        label={words.stackAlong}
        value={stack.along}
        options={ALONG.map((to) => [to, words.stackAligns[to]] as const)}
        onChange={(to) => set({ along: ALONG.find((one) => one === to) ?? 'start' })}
      />
    </>
  );
}

type SideProps = SomeProps & {
  side: (typeof SIDES)[number];
  sizing: Sizing | undefined;
  can: { content: boolean; fill: boolean };
};
const LIMITS = {
  width: { least: 'leastWidth', most: 'mostWidth' },
  height: { least: 'leastHeight', most: 'mostHeight' },
} as const;

const ENDS = ['least', 'most'] as const;

/** What one side of a shape goes by. */
function SideRow({ editor, words, ids, side, sizing, can }: SideProps) {
  return (
    <ChooseRow
      label={{ width: words.widthBy, height: words.heightBy }[side]}
      value={sizing?.[side] ?? 'fixed'}
      options={[
        ['fixed', words.sizings.fixed],
        ...(can.content ? [['content', words.sizings.content] as const] : []),
        ...(can.fill ? [['fill', words.sizings.fill] as const] : []),
      ]}
      onChange={(to) => {
        const now = to === 'content' || to === 'fill' ? to : undefined;
        editor.edit((page) => withSizing(page, ids, side, now));
      }}
    />
  );
}

/** How short and how long the sides may get that go by something. Most have no limits, and do not show the fields. */
function LimitRows({ editor, words, ids, sizing }: SomeProps & { sizing: Sizing | undefined }) {
  const [isAsked, setIsAsked] = useState(false);
  const sides = SIDES.filter((side) => sizing?.[side] !== undefined);
  if (sizing === undefined || sides.length === 0) return null;
  const set = SIDES.flatMap((side) =>
    ENDS.flatMap((limit) =>
      sizing[LIMITS[side][limit]] === undefined ? [] : [[side, limit] as const],
    ),
  );
  const isShown = isAsked || set.length > 0;
  return (
    <>
      <div className={s['checks']}>
        <Choice
          type="checkbox"
          checked={isShown}
          onChange={(on: boolean) => {
            setIsAsked(on);
            if (!on && set.length > 0)
              editor.edit((page) =>
                set.reduce((next, which) => withLimit(next, ids, which, undefined), page),
              );
          }}
        >
          {words.limits}
        </Choice>
      </div>
      {isShown
        ? sides.flatMap((side) =>
            ENDS.map((limit) => (
              <NumberRow
                key={`${side} ${limit}`}
                label={words[limit][side]}
                value={sizing[LIMITS[side][limit]] ?? 0}
                min={0}
                max={10_000}
                onChange={(length) => {
                  // While 0 is typed the fields stay
                  setIsAsked(true);
                  const to = length === 0 ? undefined : length;
                  editor.edit((page) => withLimit(page, ids, [side, limit], to), {
                    group: `${limit} ${side}`,
                  });
                }}
              />
            )),
          )
        : null}
    </>
  );
}

/** How a frame puts what lies in it in a row, and what the sides of a shape go by. */
export function StackPart({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  const can = sizingsFor(editor.scene().family, shape);
  const isStack = canStack(shape);
  if (!isStack && !can.content && !can.fill) return null;
  const { stack } = shape;
  return (
    <section className={s['part']} aria-label={words.stack}>
      <h3 className={s['title']}>{words.stack}</h3>
      {isStack ? (
        <ChooseRow
          label={words.stackWay}
          value={stack?.way ?? 'none'}
          options={(['none', ...WAYS] as const).map((way) => [way, words.stackWays[way]] as const)}
          onChange={(to) => {
            const way = WAYS.find((one) => one === to);
            editor.edit((page) => withWay(page, ids, way));
          }}
        />
      ) : null}
      {stack === undefined ? null : (
        <StackRows editor={editor} words={words} ids={ids} stack={stack} />
      )}
      {can.content || can.fill
        ? SIDES.map((side) => (
            <SideRow key={side} {...{ editor, words, ids, side, can }} sizing={shape.sizing} />
          ))
        : null}
      <LimitRows key={shape.id} {...{ editor, words, ids }} sizing={shape.sizing} />
    </section>
  );
}
