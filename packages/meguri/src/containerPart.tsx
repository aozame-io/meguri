/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Shape, Thing } from '@meguri-dev/core';
import {
  canHold,
  canStack,
  hasSideTitle,
  isLane,
  isTable,
  paramsOf,
  patched,
  plain,
  titleOf,
  withLook,
} from '@meguri-dev/core/internal';

import { Button, Choice } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import { Fold } from './fold';
import type { SomeProps } from './formatParts';
import { OrderRows } from './orderRows';

import s from './panel.module.css';

const SCROLL_WAYS = ['none', 'down', 'across', 'both'] as const;

/** The size that it was folded to is another one now. */
const withTitle = (one: Shape, change: Partial<Shape>): Shape =>
  isLane(one) ? { ...one, ...change, otherSize: one.collapsed ? one.otherSize : undefined } : one;

/** Which container the chosen shapes are in, and how the chosen containers are: what a drag does as well. */
export function ContainerPart({
  editor,
  commands,
  words,
  ids,
  shape,
}: SomeProps & { commands: Commands; shape: Shape }) {
  const { all, now } = commands.homes();
  const holds = canHold(shape);
  if (all.length === 0 && !holds) return null;
  const set = (change: (one: Shape) => Shape, group?: string): void => {
    const of = (thing: Thing): Thing => (thing.kind === 'shape' ? change(thing) : thing);
    editor.edit((page) => patched(page, ids, of), group === undefined ? {} : { group });
  };
  const nameOf = (one: Shape, at: number): string => {
    const name = one.name ?? plain(one.text).replaceAll('\n', ' ').trim();
    return name === '' ? words.containerName(at + 1) : name;
  };
  const side = hasSideTitle(shape) ? 'left' : 'top';
  return (
    <section className={s['part']} aria-label={words.container}>
      <Fold
        editor={editor}
        title={words.container}
        isSet={now !== undefined || shape.container || isLane(shape)}
      >
        {all.length === 0 ? null : (
          <ChooseRow
            label={words.isIn}
            value={now ?? ''}
            options={[
              ['', words.noContainer],
              ...all.map((one, i) => [one.id, nameOf(one, i)] as const),
            ]}
            onChange={(id) => commands.putInto(id === '' ? undefined : id)}
          />
        )}
        {all.find(({ id }) => id === now)?.scrolls === undefined ? null : (
          <Choice
            type="checkbox"
            checked={shape.stays === true}
            onChange={(stays: boolean) => set((one) => ({ ...one, stays: stays || undefined }))}
          >
            {words.stays}
          </Choice>
        )}
        {holds && !isLane(shape) ? (
          <Choice
            type="checkbox"
            checked={shape.container}
            onChange={(container: boolean) =>
              set((one) => (!canHold(one) || isLane(one) ? one : { ...one, container }))
            }
          >
            {words.holds}
          </Choice>
        ) : null}
        {shape.container && canStack(shape) ? (
          <Choice
            type="checkbox"
            checked={shape.clips === true}
            onChange={(clips: boolean) =>
              set((one) => (canStack(one) ? { ...one, clips: clips || undefined } : one))
            }
          >
            {words.clips}
          </Choice>
        ) : null}
        {shape.container && canStack(shape) ? (
          <ChooseRow
            label={words.scrolls}
            value={(shape.clips === true ? shape.scrolls : undefined) ?? 'none'}
            options={SCROLL_WAYS.map((way) => [way, words.scrollWays[way]] as const)}
            onChange={(way) => {
              // What scrolls is cut off at the edges too
              const change =
                way === 'none' ? { scrolls: undefined } : { scrolls: way, clips: true };
              set((one) => (one.container && canStack(one) ? { ...one, ...change } : one));
            }}
          />
        ) : null}
        <OrderRows commands={commands} words={words} />
        {shape.container ? (
          <Button size="s" onClick={() => commands.fold(!shape.collapsed)}>
            {shape.collapsed ? words.unfold : words.fold}
          </Button>
        ) : null}
        {isLane(shape) ? (
          <>
            <ChooseRow
              label={words.titleAt}
              value={side}
              options={[
                ['top', words.titleSides.top],
                ['left', words.titleSides.left],
              ]}
              onChange={(to) =>
                set((one) =>
                  withTitle(one, { textLook: { ...one.textLook, sideways: to === 'left' } }),
                )
              }
            />
            <NumberRow
              label={words.titleSize}
              value={titleOf(shape.box.width, shape.box.height, paramsOf(shape))}
              min={isTable(shape) ? 0 : 1}
              max={400}
              onChange={(startSize) =>
                set((one) => withTitle(one, { params: { ...one.params, startSize } }), 'title')
              }
            />
            <ColorRow
              label={words.body}
              value={shape.look.body}
              standard="#ffffff"
              words={words}
              onChange={(body) => {
                editor.edit((page) => withLook(page, ids, { body }), { group: 'body' });
              }}
            />
          </>
        ) : null}
      </Fold>
    </section>
  );
}
