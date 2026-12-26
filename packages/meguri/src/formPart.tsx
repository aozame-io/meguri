/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import {
  FEWEST_CORNERS,
  isBare,
  leversOf,
  MOST_CORNERS,
  patched,
  pulledTo,
  raysOf,
  withRays,
  type LeverName,
} from '@meguri-dev/core/internal';

import { Choice, Disclosure } from '#najimu-ui';

import { NumberRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const MOST_ROOM = 200;
/** Forms that are a piece of a turn, from one angle to another. */
const PIECES: Readonly<Record<string, readonly [from: number, to: number]>> = {
  'mxgraph.basic.pie': [0.2, 0.9],
  'mxgraph.basic.arc': [0.3, 0.1],
  'mxgraph.basic.partConcEllipse': [0.25, 0.1],
};
/** Forms that can have a second edge inside of the first one. */
const DOUBLED: ReadonlySet<string> = new Set(['rectangle', 'rhombus']);

/** The numbers that the form of a shape goes by, and what else there is about its edge and its face. */
export function FormPart({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  const { params } = shape;
  const levers = leversOf(shape, shape.box).filter(({ name }) => name !== 'arcSize');
  const change = (made: (now: Shape) => Shape, group?: string): void => {
    editor.edit(
      (page) => patched(page, ids, (thing) => (thing.kind === 'shape' ? made(thing) : thing)),
      group === undefined ? {} : { group: `form ${group}` },
    );
  };
  /** Of the other chosen shapes those that have such a number too, each within its own limits. */
  const pull = (name: LeverName, value: number): void =>
    change((now) => {
      const own = leversOf(now, now.box).find((one) => one.name === name);
      return own === undefined ? now : pulledTo(now, own, value);
    }, name);
  const set = (name: string, value: number, group?: string): void =>
    change((now) => ({ ...now, params: { ...now.params, [name]: value } }), group);
  const check = (name: string, label: string) => (
    <Choice
      type="checkbox"
      checked={params[name] === 1}
      onChange={(on: boolean) => set(name, on ? 1 : 0)}
    >
      {label}
    </Choice>
  );
  const piece = PIECES[shape.shape];
  const rays = raysOf(shape);
  const degrees = (name: 'startAngle' | 'endAngle', standard: number) => (
    <NumberRow
      label={words[name]}
      value={(params[name] ?? standard) * 360}
      min={0}
      max={360}
      step={5}
      unit="°"
      onChange={(angle) => set(name, angle / 360, name)}
    />
  );
  return (
    <section className={s['part']} aria-label={words.formDetails}>
      <Disclosure
        title={words.formDetails}
        level={3}
        open={levers.length > 0 || piece !== undefined || rays !== undefined}
      >
        <div className={s['inside']}>
          {levers.map(({ name, value, most, unit }) => (
            <NumberRow
              key={name}
              label={words.levers[name]}
              value={unit === 'px' ? value : value * 100}
              min={0}
              max={unit === 'px' ? Math.floor(most) : most * 100}
              unit={unit === 'px' ? 'px' : '%'}
              onChange={(next) => pull(name, unit === 'px' ? next : next / 100)}
            />
          ))}
          {rays === undefined ? null : (
            <>
              <NumberRow
                label={words.cornerCount}
                value={rays.corners}
                min={FEWEST_CORNERS}
                max={MOST_CORNERS}
                onChange={(corners) => change((now) => withRays(now, { corners }), 'corners')}
              />
              <NumberRow
                label={words.starDepth}
                value={Math.round(rays.inner * 100)}
                min={1}
                max={100}
                unit="%"
                onChange={(percent) =>
                  change((now) => withRays(now, { inner: percent / 100 }), 'inner')
                }
              />
            </>
          )}
          {piece === undefined ? null : (
            <>
              {degrees('startAngle', piece[0])}
              {degrees('endAngle', piece[1])}
            </>
          )}
          {shape.shape === 'mxgraph.basic.partConcEllipse' ? (
            <NumberRow
              label={words.arcWidth}
              value={(params['arcWidth'] ?? 0.5) * 100}
              min={0}
              max={100}
              unit="%"
              onChange={(percent) => set('arcWidth', percent / 100, 'arcWidth')}
            />
          ) : null}
          {shape.shape === 'isoCube' ? (
            <NumberRow
              label={words.isoAngle}
              value={params['isoAngle'] ?? 15}
              min={1}
              max={60}
              unit="°"
              onChange={(angle) => set('isoAngle', angle, 'isoAngle')}
            />
          ) : null}
          <NumberRow
            label={words.roomForLines}
            value={params['perimeterSpacing'] ?? 0}
            min={0}
            max={MOST_ROOM}
            unit="px"
            onChange={(room) => set('perimeterSpacing', room, 'room')}
          />
          {shape.look.fill === undefined || isBare(shape.shape)
            ? null
            : check('glass', words.glass)}
          {DOUBLED.has(shape.shape) ? check('double', words.doubleEdge) : null}
        </div>
      </Disclosure>
    </section>
  );
}
