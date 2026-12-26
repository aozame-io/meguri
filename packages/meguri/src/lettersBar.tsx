/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import {
  BoldIcon,
  EraserIcon,
  ItalicIcon,
  ListIcon,
  MinusIcon,
  PlusIcon,
  UnderlineIcon,
} from '#icons';
import { useLayoutEffect, useRef } from '#jsx';
import { ToolButton } from '#najimu-ui';

import { NumbersIcon } from './numbersIcon';
import { StrikeIcon } from './strikeIcon';
import { swatchesOf } from './swatches';
import type { DiagramWords } from './words';

import s from './letters.module.css';

const SIGNS = [
  { sign: 'bold', icon: <BoldIcon /> },
  { sign: 'italic', icon: <ItalicIcon /> },
  { sign: 'underline', icon: <UnderlineIcon /> },
  { sign: 'strike', icon: <StrikeIcon /> },
] as const;
const LISTS = [
  { list: 'dot', icon: <ListIcon /> },
  { list: 'number', icon: <NumbersIcon /> },
] as const;
/** The strong colors; the soft ones cannot be read on paper. */
const STRONG = 8;

/** The buttons beside the field a text is typed in, for the letters that are chosen there. */
export function LettersBar({ stage, words }: { stage: Stage; words: DiagramWords }) {
  const ref = useRef<HTMLDivElement>(null);
  // At once: before it, a press on a button would take the focus out of the field, which closes it
  useLayoutEffect(() => {
    stage.letters.barOn(ref.current ?? undefined);
    return () => stage.letters.barOn(undefined);
  }, [stage]);
  const { letters } = stage.editor.state();
  const { change } = stage.letters;
  const size = letters?.size ?? 12;
  return (
    <div ref={ref} className={s['letters']} role="toolbar" aria-label={words.letters}>
      {SIGNS.map(({ sign, icon }) => (
        <ToolButton
          key={sign}
          icon={icon}
          label={words[sign]}
          pressed={letters?.[sign] === true}
          onClick={() => change({ [sign]: letters?.[sign] !== true })}
        />
      ))}
      {LISTS.map(({ list, icon }) => (
        <ToolButton
          key={list}
          icon={icon}
          label={words.lists[list]}
          pressed={letters?.list === list}
          onClick={() => change({ list: letters?.list === list ? undefined : list })}
        />
      ))}
      <ToolButton
        icon={<MinusIcon />}
        label={words.smaller}
        disabled={size <= 4}
        onClick={() => change({ size: Math.max(4, size - 2) })}
      />
      <ToolButton
        icon={<PlusIcon />}
        label={words.larger}
        onClick={() => change({ size: size + 2 })}
      />
      <span className={s['colors']}>
        {swatchesOf(words.colorNames)
          .slice(-STRONG)
          .map(({ value, title }) => (
            <button
              key={value}
              type="button"
              className={s['color']}
              style={{ color: value }}
              title={title}
              aria-label={title}
              aria-pressed={letters?.color === value ? 'true' : 'false'}
              onClick={() => change({ color: value })}
            />
          ))}
      </span>
      <ToolButton
        icon={<EraserIcon />}
        label={words.plainLetters}
        onClick={() => change(undefined)}
      />
    </div>
  );
}
