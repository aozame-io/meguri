/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Look, Shape } from '@meguri-dev/core';
import {
  canPaint,
  canRound,
  CORNER_SMOOTH,
  hasOwnRadii,
  isRectangle,
  patched,
  radiiOf,
  soundBorder,
  TIP,
  withRadii,
  type Border,
} from '@meguri-dev/core/internal';

import { Choice } from '#najimu-ui';

import { ChooseRow, NumberRow, TextRow } from './fields';
import { Fold } from './fold';
import type { SomeProps } from './formatParts';
import { HandLineRows } from './handLineRows';
import { PaintStack } from './paintsPart';
import { sourcesIn } from './sourcesIn';

import s from './panel.module.css';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
const MOST = 1000;
/** From the upper row to the lower one, as they stand on the shape. */
const CORNERS = [
  [0, 'topLeft'],
  [1, 'topRight'],
  [3, 'bottomLeft'],
  [2, 'bottomRight'],
] as const;

type BorderPartProps = SomeProps & { commands: Commands; look: Look; shape: Shape };

/** Where the line lies and how it looks at its ends and corners. */
export function BorderPart({ editor, commands, words, ids, look, shape }: BorderPartProps) {
  const { border = {}, dash, stroke, strokeWidth } = look;
  const { sides } = border;
  const smooth = shape.params[CORNER_SMOOTH] ?? 0;
  const isSet = look.border !== undefined || hasOwnRadii(shape.params) || smooth > 0;
  /** Each of the chosen shapes keeps what is not changed. */
  const change = (made: (now: Shape) => Shape, group?: string): void => {
    editor.edit(
      (page) => patched(page, ids, (thing) => (thing.kind === 'shape' ? made(thing) : thing)),
      group === undefined ? {} : { group: `border ${group}` },
    );
  };
  const lookAs = (made: (now: Look) => Partial<Look>, group?: string): void =>
    change((now) => ({ ...now, look: { ...now.look, ...made(now.look) } }), group);
  const set = (next: Border, group?: string): void =>
    lookAs((now) => ({ border: soundBorder({ ...now.border, ...next }) }), group);
  const isPulled = commands.blended()?.index === 'widths';
  const onPull = (): void => {
    if (isPulled) commands.endBlending();
    else commands.blend('widths');
  };
  const usual = { top: strokeWidth, right: strokeWidth, bottom: strokeWidth, left: strokeWidth };
  const [long = 0, gap = 0] = dash;
  // Those of a file may be lengths for a line of width 1
  const by = look.dashStays === true ? 1 : Math.max(1, strokeWidth);
  const radii = radiiOf({ ...shape, flipX: false, flipY: false });
  const { linePlaces, lineEndKinds, lineCornerKinds, cornerNames } = words;
  return (
    <section className={s['part']} aria-label={words.border}>
      <Fold editor={editor} title={words.border} isSet={isSet}>
        {stroke === undefined ? null : (
          <>
            <ChooseRow
              label={words.linePlace}
              value={border.place ?? 'center'}
              options={[
                ['center', linePlaces.center],
                ['inside', linePlaces.inside],
                ['outside', linePlaces.outside],
              ]}
              onChange={(to) => set({ place: to === 'center' ? undefined : to })}
            />
            <ChooseRow
              label={words.lineCorners}
              value={border.join ?? 'round'}
              options={[
                ['round', lineCornerKinds.round],
                ['miter', lineCornerKinds.miter],
                ['bevel', lineCornerKinds.bevel],
              ]}
              onChange={(to) => set({ join: to === 'round' ? undefined : to })}
            />
            <ChooseRow
              label={words.lineEnds}
              value={border.cap ?? 'flat'}
              options={[
                ['flat', lineEndKinds.flat],
                ['round', lineEndKinds.round],
                ['square', lineEndKinds.square],
              ]}
              onChange={(to) => set({ cap: to === 'flat' ? undefined : to })}
            />
          </>
        )}
        {stroke === undefined || !canPaint(shape) ? null : (
          <HandLineRows
            words={words}
            border={border}
            set={set}
            pull={ids.length === 1 ? { isOn: isPulled, onPull } : undefined}
          />
        )}
        {stroke === undefined || dash.length === 0 ? null : (
          <>
            <NumberRow
              label={words.dashLong}
              value={long * by}
              min={0}
              max={MOST}
              unit="px"
              onChange={(next) =>
                lookAs(() => ({ dash: [next, gap * by], dashStays: true }), 'dash')
              }
            />
            <NumberRow
              label={words.dashGap}
              value={gap * by}
              min={1}
              max={MOST}
              unit="px"
              onChange={(next) =>
                lookAs(() => ({ dash: [long * by, next], dashStays: true }), 'gap')
              }
            />
            <TextRow
              label={words.dashAll}
              value={dash.map((length) => String(Math.round(length * by * 100) / 100)).join(' ')}
              onChange={(said) => {
                const lengths = said.split(/[\s,]+/u).map(Number);
                const isWhole = lengths.every((one) => one >= 0 && one <= MOST);
                // While it is typed, a line of nothing but gaps would come and go
                if (isWhole && lengths.some((one) => one > 0))
                  lookAs(() => ({ dash: lengths, dashStays: true }), 'dashes');
              }}
            />
          </>
        )}
        {stroke === undefined || border.join !== 'miter' ? null : (
          <NumberRow
            label={words.sharpest}
            value={border.tip ?? TIP}
            min={1}
            max={180}
            unit="°"
            onChange={(tip) => set({ tip }, 'tip')}
          />
        )}
        {stroke === undefined || !isRectangle(shape) ? null : (
          <Choice
            type="checkbox"
            checked={sides !== undefined}
            onChange={(on: boolean) => set({ sides: on ? usual : undefined })}
          >
            {words.eachSide}
          </Choice>
        )}
        {stroke === undefined || sides === undefined || !isRectangle(shape) ? null : (
          <div className={s['pairs']}>
            {SIDES.map((side) => (
              <NumberRow
                key={side}
                label={words.sides[side]}
                value={sides[side]}
                min={0}
                max={MOST}
                step={0.5}
                onChange={(wide) =>
                  lookAs(
                    (now) => ({
                      border: soundBorder({
                        ...now.border,
                        sides: { ...(now.border?.sides ?? usual), [side]: wide },
                      }),
                    }),
                    side,
                  )
                }
              />
            ))}
          </div>
        )}
        {!look.rounded || !isRectangle(shape) ? null : (
          <Choice
            type="checkbox"
            checked={hasOwnRadii(shape.params)}
            onChange={(on: boolean) =>
              editor.edit((page) => withRadii(page, ids, on ? radii : undefined))
            }
          >
            {words.eachCorner}
          </Choice>
        )}
        {look.rounded && hasOwnRadii(shape.params) && isRectangle(shape) ? (
          <div className={s['pairs']}>
            {CORNERS.map(([corner, name]) => (
              <NumberRow
                key={name}
                label={cornerNames[name]}
                value={radii[corner]}
                min={0}
                max={MOST}
                onChange={(radius) =>
                  editor.edit(
                    (page) => {
                      const now = page.things.find(({ id }) => id === shape.id);
                      const [a, b, c, d] =
                        now?.kind === 'shape'
                          ? radiiOf({ ...now, flipX: false, flipY: false })
                          : radii;
                      const next = [a, b, c, d].with(corner, radius);
                      return withRadii(page, ids, [
                        next[0] ?? a,
                        next[1] ?? b,
                        next[2] ?? c,
                        next[3] ?? d,
                      ]);
                    },
                    { group: `corner ${name}` },
                  )
                }
              />
            ))}
          </div>
        ) : null}
        {look.rounded && canRound(shape.shape) ? (
          <NumberRow
            label={words.cornerSmooth}
            value={smooth * 100}
            min={0}
            max={100}
            step={10}
            unit="%"
            onChange={(percent) =>
              change(
                (now) => ({
                  ...now,
                  params: { ...now.params, [CORNER_SMOOTH]: percent / 100 },
                }),
                'smooth',
              )
            }
          />
        ) : null}
        {stroke === undefined || !canPaint(shape) ? null : (
          <PaintStack
            words={words}
            title={words.linePaints}
            paints={border.paints ?? []}
            color={stroke}
            sources={sourcesIn(editor, commands, words)}
            onChange={(paint, group) =>
              lookAs(
                (now) => ({
                  border: soundBorder({ ...now.border, paints: paint(now.border?.paints ?? []) }),
                }),
                group === undefined ? undefined : `paint ${group}`,
              )
            }
          />
        )}
      </Fold>
    </section>
  );
}
