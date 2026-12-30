/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Line } from '@meguri-dev/core';
import {
  ARROW_KEYS,
  arrowOf,
  isFilled,
  JUMPS,
  keyOfArrow,
  NO_ARROW,
  patched,
  withLine,
  withLook,
  type Body,
} from '@meguri-dev/core/internal';

import { Choice, Heading } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import { Fold } from './fold';
import type { SomeProps } from './formatParts';
import { LineLookRows } from './lineLookRows';
import type { BodyName, RouteName } from './lineWords';

import s from './panel.module.css';

const FLOWS = ['dash', 'dot', 'ring'] as const;
/** The ways of a line, as they are offered. */
const WAYS: Readonly<Record<RouteName, Pick<Line, 'route' | 'leans' | 'curved'>>> = {
  around: { route: 'around', leans: undefined, curved: false },
  orthogonal: { route: 'orthogonal', leans: undefined, curved: false },
  across: { route: 'orthogonal', leans: 'across', curved: false },
  down: { route: 'orthogonal', leans: 'down', curved: false },
  entity: { route: 'orthogonal', leans: 'entity', curved: false },
  isometric: { route: 'orthogonal', leans: 'isometric', curved: false },
  isometricDown: { route: 'orthogonal', leans: 'isometricDown', curved: false },
  straight: { route: 'straight', leans: undefined, curved: false },
  curved: { route: 'orthogonal', leans: undefined, curved: true },
};
const ROUTES = [
  'around',
  'orthogonal',
  'across',
  'down',
  'entity',
  'isometric',
  'isometricDown',
  'straight',
  'curved',
] as const;
const routeOf = ({ route, leans, curved }: Line): RouteName => {
  if (curved) return 'curved';
  return route === 'straight' ? route : (leans ?? route);
};

/** What a line is made of, as it is offered; the widths are for new ones. */
const BODIES: Readonly<Record<BodyName, Body | undefined>> = {
  single: undefined,
  double: { as: 'double', width: 4 },
  arrow: { as: 'arrow', width: 10, start: 20, end: 20 },
  taper: { as: 'taper', start: 12, end: 2 },
  pipe: { as: 'pipe', width: 10 },
  wire: { as: 'wire' },
  lined: { as: 'lined' },
  bolt: { as: 'bolt' },
  zigzag: { as: 'zigzag' },
};

const BODY_NAMES = [
  'single',
  'double',
  'arrow',
  'taper',
  'pipe',
  'wire',
  'lined',
  'bolt',
  'zigzag',
] as const;

/** Wide enough to be seen, where a file that says nothing means 6. */
const HOP = 10;

/** Whether a line has something of what few need. */
const isFine = ({ start, end, apart, flow, jump, follows, look }: Line): boolean =>
  look.border !== undefined ||
  follows === true ||
  flow !== undefined ||
  jump !== undefined ||
  [apart?.from, apart?.to].some((gap = 0) => gap !== 0) ||
  [start, end].some(({ head, size }) => head !== 'none' && size !== NO_ARROW.size);

/** The way of lines, and what stands at their ends. */
export function LinePart({
  editor,
  commands,
  words,
  ids,
  line,
}: SomeProps & { commands: Commands; line: Line }) {
  const set = (change: Partial<Line>, group?: string): void => {
    editor.edit((page) => withLine(page, ids, change), group === undefined ? {} : { group });
  };
  const arrows = ARROW_KEYS.map((key) => [key, words.arrowNames[key] ?? key] as const);
  const { body, apart = { from: 0, to: 0 } } = line;
  /** Those of another kind stay as they are. */
  const resize = (to: (own: Body) => Body, group: string): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) =>
          thing.kind === 'line' && thing.body !== undefined
            ? { ...thing, body: to(thing.body) }
            : thing,
        ),
      { group },
    );
  };
  const known = (value: string): (readonly [string, string])[] =>
    ARROW_KEYS.includes(value) ? arrows : [...arrows, [value, value]];
  return (
    <section className={s['part']} aria-label={words.connector}>
      <Heading level={3} className={s['title']}>
        {words.connector}
      </Heading>
      <ChooseRow
        label={words.route}
        value={routeOf(line)}
        options={ROUTES.map((name) => [name, words.routes[name]])}
        onChange={(to) => set(WAYS[ROUTES.find((one) => one === to) ?? 'orthogonal'])}
      />
      {line.route === 'straight' ? (
        <Choice
          type="checkbox"
          checked={line.upright === true}
          onChange={(on: boolean) => set({ upright: on ? true : undefined })}
        >
          {words.upright}
        </Choice>
      ) : null}
      <ChooseRow
        label={words.lineBody}
        value={body?.as ?? 'single'}
        options={BODY_NAMES.map((name) => [name, words.lineBodies[name]])}
        onChange={(to) => {
          const next = BODIES[BODY_NAMES.find((one) => one === to) ?? 'single'];
          // A tapered arrow is only seen well with a color inside, which the others did not ask for
          const { fill, stroke } = line.look;
          const isTaper = next?.as === 'taper';
          const hasOwn = isTaper ? fill !== undefined : body?.as !== 'taper' || fill !== stroke;
          editor.edit((page) => {
            const made = withLine(page, ids, { body: next });
            return hasOwn ? made : withLook(made, ids, { fill: isTaper ? stroke : undefined });
          });
        }}
      />
      {body !== undefined && 'width' in body ? (
        <NumberRow
          label={words.bodyWidth}
          value={body.width}
          min={1}
          max={1000}
          onChange={(width) =>
            resize((own) => ('width' in own ? { ...own, width } : own), 'body-width')
          }
        />
      ) : null}
      {body?.as === 'arrow' ? (
        <NumberRow
          label={words.headWidth}
          value={body.end}
          min={0}
          max={1000}
          onChange={(by) =>
            resize(
              (own) => (own.as === 'arrow' ? { ...own, start: by, end: by } : own),
              'head-width',
            )
          }
        />
      ) : null}
      {body?.as === 'taper' ? (
        <div className={s['pairs']}>
          {(['start', 'end'] as const).map((end) => (
            <NumberRow
              key={end}
              label={end === 'start' ? words.taperStart : words.taperEnd}
              value={body[end]}
              min={0}
              max={1000}
              onChange={(by) =>
                resize((own) => (own.as === 'taper' ? { ...own, [end]: by } : own), `taper-${end}`)
              }
            />
          ))}
        </div>
      ) : null}
      {isFilled(body) ? (
        <ColorRow
          label={words.lineFill}
          value={line.look.fill}
          standard="#ffffff"
          words={words}
          onChange={(fill) =>
            editor.edit((page) => withLook(page, ids, { fill }), { group: 'line-fill' })
          }
        />
      ) : null}
      {(['start', 'end'] as const).map((end) => (
        <ChooseRow
          key={end}
          label={end === 'start' ? words.lineStart : words.lineEnd}
          value={keyOfArrow(line[end])}
          options={known(keyOfArrow(line[end]))}
          onChange={(key) => set({ [end]: arrowOf(key, line[end]) })}
        />
      ))}
      <Fold editor={editor} title={words.moreLine} isSet={isFine(line)} level={4}>
        <div className={s['pairs']}>
          {(['start', 'end'] as const).map((end) =>
            line[end].head === 'none' ? null : (
              <NumberRow
                key={end}
                label={end === 'start' ? words.startSize : words.endSize}
                value={line[end].size}
                min={1}
                max={200}
                onChange={(size) => set({ [end]: { ...line[end], size } }, `${end}-size`)}
              />
            ),
          )}
          {(['from', 'to'] as const).map((end) => (
            <NumberRow
              key={end}
              label={end === 'from' ? words.startGap : words.endGap}
              value={apart[end]}
              min={0}
              max={1000}
              onChange={(by) => set({ apart: { ...apart, [end]: by } }, `${end}-gap`)}
            />
          ))}
        </div>
        <ChooseRow
          label={words.flow}
          value={line.flow?.as ?? 'none'}
          options={[
            ['none', words.flows.none],
            ['dash', words.flows.dash],
            ['dot', words.flows.dot],
            ['ring', words.flows.ring],
          ]}
          onChange={(to) => {
            const as = FLOWS.find((one) => one === to);
            // The time means something else for each of them, so it does not go over to another
            set({ flow: as && { as, reverse: line.flow?.reverse ?? false } });
          }}
        />
        {line.flow === undefined ? null : (
          <Choice
            type="checkbox"
            checked={line.flow.reverse}
            onChange={(reverse: boolean) => set({ flow: line.flow && { ...line.flow, reverse } })}
          >
            {words.flowReverse}
          </Choice>
        )}
        <Choice
          type="checkbox"
          checked={line.follows === true}
          onChange={(on: boolean) => set({ follows: on ? true : undefined })}
        >
          {words.follows}
        </Choice>
        {line.curved ? null : (
          <ChooseRow
            label={words.jump}
            value={line.jump?.as ?? 'none'}
            options={(['none', ...JUMPS] as const).map((as) => [as, words.jumps[as]])}
            onChange={(to) => {
              const as = JUMPS.find((one) => one === to);
              set({ jump: as && { as, size: line.jump?.size ?? HOP } });
            }}
          />
        )}
        {line.curved || line.jump === undefined ? null : (
          <NumberRow
            label={words.jumpSize}
            value={line.jump.size}
            min={1}
            max={100}
            onChange={(size) => set({ jump: line.jump && { ...line.jump, size } }, 'jump')}
          />
        )}
        <LineLookRows {...{ editor, commands, words, ids, line }} />
      </Fold>
    </section>
  );
}
