/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Line, Shape } from '@meguri-dev/core';
import {
  LINE_KINDS,
  LINE_WAYS,
  LONGEST_MOTION,
  MOTION_AGAIN,
  MOTION_KINDS,
  MOTION_WAYS,
  motionLike,
  type MotionWay,
} from '@meguri-dev/core/internal';

import { Button } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import { Fold } from './fold';
import type { PanelProps } from './formatParts';
import { sharesOf } from './motionValues';

import s from './panel.module.css';

type MotionPartProps = PanelProps & { commands: Commands; thing: Shape | Line };

function ValueRow({
  commands,
  words,
  thing,
  way,
}: Omit<MotionPartProps, 'editor'> & { way: MotionWay }) {
  const { times, unit } = sharesOf(way);
  return (
    <NumberRow
      label={words.motionWays[way]}
      value={commands.motionValue(thing, way) * times}
      min={way === 'opacity' || way === 'scale' || way === 'drawn' ? 0 : undefined}
      max={way === 'opacity' || way === 'drawn' ? 100 : undefined}
      unit={unit}
      onChange={(value) => commands.setMotion(way, value / times)}
    />
  );
}

/** How the chosen shapes move by themselves. */
export function MotionPart({ editor, commands, words, thing }: MotionPartProps) {
  const { motion } = thing;
  const isLine = thing.kind === 'line';
  const { time } = editor.state();
  const kind = MOTION_KINDS.find(
    (one) =>
      motion !== undefined &&
      JSON.stringify(motionLike(one, motion.length)) === JSON.stringify(motion),
  );
  const isOwn = motion !== undefined && kind === undefined;
  return (
    <section className={s['part']} aria-label={words.motion}>
      <Fold editor={editor} title={words.motion} isSet={motion !== undefined || time !== undefined}>
        <ChooseRow
          label={words.motionLike}
          value={kind ?? (isOwn ? 'own' : 'none')}
          options={[
            ['none', words.motionKinds.none] as const,
            ...(isLine ? LINE_KINDS : MOTION_KINDS).map(
              (one) => [one, words.motionKinds[one]] as const,
            ),
            ...(isOwn ? [['own', words.motionKinds.own] as const] : []),
          ]}
          onChange={(to) => {
            if (to !== 'own') commands.moveLike(MOTION_KINDS.find((one) => one === to));
          }}
        />
        {motion === undefined ? null : (
          <>
            <NumberRow
              label={words.motionLength}
              value={motion.length / 1000}
              min={0.1}
              max={LONGEST_MOTION / 1000}
              step={0.1}
              unit="s"
              onChange={(seconds) => commands.lengthenMotion(seconds * 1000)}
            />
            <ChooseRow
              label={words.motionAgain}
              value={motion.again ?? 'once'}
              options={(['once', ...MOTION_AGAIN] as const).map(
                (one) => [one, words.motionAgains[one]] as const,
              )}
              onChange={(to) => commands.repeatMotion(MOTION_AGAIN.find((one) => one === to))}
            />
          </>
        )}
        <Button
          size="s"
          aria-expanded={time !== undefined}
          onClick={() => commands.showTime(time === undefined ? 0 : undefined)}
        >
          {words.showTimes}
        </Button>
        {time === undefined
          ? null
          : (isLine ? LINE_WAYS : MOTION_WAYS).map((way) => (
              <ValueRow key={way} commands={commands} words={words} thing={thing} way={way} />
            ))}
      </Fold>
    </section>
  );
}
