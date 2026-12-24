/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape, Stack } from '@meguri-dev/core';
import { canStack, sizingsFor, withSizing, withStack, withWay } from '@meguri-dev/core/internal';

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

/** How a frame puts what lies in it in a row, and what the sides of a shape go by. */
export function StackPart({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  const can = sizingsFor(editor.scene().family, shape);
  const isStack = canStack(shape);
  if (!isStack && !can.content && !can.fill) return null;
  const { stack, sizing } = shape;
  const by = { width: words.widthBy, height: words.heightBy };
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
            <ChooseRow
              key={side}
              label={by[side]}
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
          ))
        : null}
    </section>
  );
}
