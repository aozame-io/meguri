/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Shape, Sizing, Stack } from '@meguri-dev/core';
import {
  canStack,
  MOST_COLUMNS,
  sizingsFor,
  withGrid,
  withLimit,
  withSizing,
  withStack,
  withWay,
} from '@meguri-dev/core/internal';

import { useState } from '#jsx';
import { Choice } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import { Fold } from './fold';
import type { SomeProps } from './formatParts';
import { InStackRows } from './inStackRows';
import { LengthRow } from './lengthRow';

import s from './panel.module.css';

const WAYS = ['row', 'column', 'grid'] as const;
const ALIGNS = ['start', 'center', 'end'] as const;
const ALONG = [...ALIGNS, 'between'] as const;
const IN_ROW = [...ALIGNS, 'baseline'] as const;
/** What a grid begins with. */
const COLUMNS = 3;
const SIDES = ['width', 'height'] as const;

type OfAll = SomeProps & { commands: Commands };
function StackRows({ editor, commands, words, ids, stack }: OfAll & { stack: Stack }) {
  const { padding, way, columns } = stack;
  const isGrid = way === 'row' && columns !== undefined;
  const wraps = isGrid || stack.wraps === true;
  const aligns = way === 'row' ? IN_ROW : ALIGNS;
  const set = (change: Partial<Stack>, group?: string): void => {
    editor.edit((page) => withStack(page, ids, change), group === undefined ? {} : { group });
  };
  return (
    <>
      {isGrid ? (
        <NumberRow
          label={words.stackColumns}
          value={columns}
          min={1}
          max={MOST_COLUMNS}
          onChange={(count) => editor.edit((page) => withGrid(page, ids, count), { group: 'grid' })}
        />
      ) : null}
      <LengthRow
        {...{ editor, commands, words }}
        part="gap"
        label={words.gap}
        value={stack.gap}
        min={0}
        max={1000}
        onChange={(gap) => set({ gap }, 'gap')}
      />
      {way === 'row' && !isGrid ? (
        <div className={s['checks']}>
          <Choice
            type="checkbox"
            checked={stack.wraps === true}
            onChange={(on: boolean) =>
              set(on ? { wraps: true } : { wraps: undefined, lineGap: undefined })
            }
          >
            {words.wrap}
          </Choice>
        </div>
      ) : null}
      {way === 'row' && wraps ? (
        <NumberRow
          label={words.lineGap}
          value={stack.lineGap ?? stack.gap}
          min={0}
          max={1000}
          onChange={(lineGap) => set({ lineGap }, 'lines')}
        />
      ) : null}
      <LengthRow
        {...{ editor, commands, words }}
        part="across"
        label={words.paddingAcross}
        value={padding.left}
        min={0}
        max={1000}
        onChange={(side) => set({ padding: { ...padding, left: side, right: side } }, 'across')}
      />
      <LengthRow
        {...{ editor, commands, words }}
        part="down"
        label={words.paddingDown}
        value={padding.top}
        min={0}
        max={1000}
        onChange={(side) => set({ padding: { ...padding, top: side, bottom: side } }, 'down')}
      />
      <ChooseRow
        label={words.stackAlign}
        value={aligns.find((one) => one === stack.align) ?? 'start'}
        options={aligns.map((to) => [to, words.stackAligns[to]] as const)}
        onChange={(to) => set({ align: IN_ROW.find((one) => one === to) ?? 'start' })}
      />
      <ChooseRow
        label={words.stackAlong}
        value={isGrid && stack.along === 'between' ? 'start' : stack.along}
        options={(isGrid ? ALIGNS : ALONG).map((to) => [to, words.stackAligns[to]] as const)}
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

/** A text is as large as its letters from the start. */
const isPlainText = ({ shape, sizing = {} }: Shape): boolean =>
  shape === 'text' &&
  Object.entries(sizing).every(
    ([side, by]) => (side === 'width' || side === 'height') && by === 'content',
  );

/** How a frame puts what lies in it in a row, and what the sides of a shape go by. */
export function StackPart({ editor, commands, words, ids, shape }: OfAll & { shape: Shape }) {
  const can = sizingsFor(editor.scene().family, shape);
  const isStack = canStack(shape);
  const home = editor.scene().family.byId.get(shape.parent ?? '');
  const isInOne = home?.kind === 'shape' && home.stack !== undefined;
  if (!isStack && !can.content && !can.fill && !isInOne) return null;
  const { stack } = shape;
  const now = stack?.way === 'row' && stack.columns !== undefined ? 'grid' : stack?.way;
  return (
    <section className={s['part']} aria-label={words.stack}>
      <Fold
        editor={editor}
        title={words.stack}
        isNear={shape.container}
        isSet={
          stack !== undefined || isInOne || (shape.sizing !== undefined && !isPlainText(shape))
        }
      >
        {isStack ? (
          <ChooseRow
            label={words.stackWay}
            value={now ?? 'none'}
            options={(['none', ...WAYS] as const).map(
              (way) => [way, words.stackWays[way]] as const,
            )}
            onChange={(to) => {
              const way = WAYS.find((one) => one === to);
              editor.edit((page) =>
                way === 'grid'
                  ? withGrid(page, ids, COLUMNS)
                  : withWay(withGrid(page, ids, undefined), ids, way),
              );
            }}
          />
        ) : null}
        {stack === undefined ? null : <StackRows {...{ editor, commands, words, ids, stack }} />}
        <InStackRows {...{ editor, words, ids, shape }} />
        {can.content || can.fill
          ? SIDES.map((side) => (
              <SideRow key={side} {...{ editor, words, ids, side, can }} sizing={shape.sizing} />
            ))
          : null}
        <LimitRows key={shape.id} {...{ editor, words, ids }} sizing={shape.sizing} />
      </Fold>
    </section>
  );
}
