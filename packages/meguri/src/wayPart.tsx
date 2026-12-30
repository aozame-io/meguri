/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { isSmooth } from '@meguri-dev/core/internal';

import { PencilIcon, PlusIcon, TrashIcon } from '#icons';
import { Button, Choice, Heading, Muted, ToolButton } from '#najimu-ui';

import { CarvePart } from './carvePart';
import { NumberRow } from './fields';
import { Fold } from './fold';
import type { PanelProps } from './formatParts';

import s from './panel.module.css';

/** The points of a form: shown on the drawing, and the chosen one in numbers. */
export function WayPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  if (commands.canJoin())
    return (
      <section className={s['part']} aria-label={words.points}>
        <Heading level={3} className={s['title']}>
          {words.points}
        </Heading>
        <Button size="s" onClick={() => commands.joinWays()}>
          {words.joinEnds}
        </Button>
      </section>
    );
  if (commands.shapedBy() === undefined) return null;
  const shaped = commands.shaped();
  const { way, chosen = [] } = shaped ?? {};
  const at = chosen.length === 1 ? shaped?.knot : undefined;
  const knot = at === undefined ? undefined : way?.knots[at];
  return (
    <section className={s['part']} aria-label={words.points}>
      <Fold editor={editor} title={words.points} isSet={shaped !== undefined}>
        <div className={s['tools']}>
          <ToolButton
            icon={<PencilIcon />}
            label={words.editPoints}
            pressed={shaped !== undefined}
            onClick={() => {
              if (shaped === undefined) commands.shape();
              else commands.endShaping();
            }}
          />
        </div>
        {way === undefined || way.starts !== undefined ? null : (
          <div className={s['checks']}>
            <Choice
              type="checkbox"
              checked={way.closed}
              onChange={(closed: boolean) => commands.closeWay(closed)}
            >
              {words.closedWay}
            </Choice>
          </div>
        )}
        {way === undefined || at === undefined || knot === undefined ? null : (
          <div role="group" aria-label={words.point(at + 1)}>
            <div className={s['pairs']}>
              {(['x', 'y'] as const).map((axis) => (
                <NumberRow
                  key={axis}
                  label={words[axis]}
                  value={knot.at[axis]}
                  onChange={(value) => commands.putKnot(at, { ...knot.at, [axis]: value })}
                />
              ))}
            </div>
            <div className={s['checks']}>
              <Choice
                type="checkbox"
                checked={isSmooth(knot)}
                onChange={() => commands.turnKnot(at)}
              >
                {words.roundPoint}
              </Choice>
            </div>
            <div className={s['tools']}>
              <ToolButton
                icon={<PlusIcon />}
                label={words.addPoint}
                disabled={!way.closed && at === way.knots.length - 1}
                onClick={() => commands.divide(at)}
              />
              <ToolButton
                icon={<TrashIcon />}
                label={words.removePoint}
                onClick={() => commands.removeKnots()}
              />
              {commands.canCut(at) ? (
                <Button size="s" onClick={() => commands.cutAt(at)}>
                  {words.cutHere}
                </Button>
              ) : null}
            </div>
          </div>
        )}
        {chosen.length < 2 ? null : (
          <div className={s['tools']}>
            <Muted>{words.manyPoints(chosen.length)}</Muted>
            <ToolButton
              icon={<TrashIcon />}
              label={words.removePoints}
              onClick={() => commands.removeKnots()}
            />
          </div>
        )}
        {chosen.length === 0 ? <CarvePart commands={commands} words={words} /> : null}
      </Fold>
    </section>
  );
}
