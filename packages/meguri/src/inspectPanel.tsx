/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { CopyIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Button, Muted } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './inspect.module.css';

type Fact = readonly [name: string, value: number, unit?: string];
const shown = (value: number): string => String(Math.round(value * 100) / 100);

function Facts({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className={s['facts']}>
      {facts.map(([name, value, unit = 'px']) => (
        <div key={name} className={s['fact']}>
          <dt>{name}</dt>
          <dd>{`${shown(value)}${unit === '°' ? '' : ' '}${unit}`}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The CSS as it is read, with a button that takes it along. */
function Css({ css, words }: { css: string; words: DiagramWords }) {
  const ref = useRef<HTMLPreElement>(null);
  // What was copied: other CSS is not said to be
  const [copied, setCopied] = useState('');
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(css);
      setCopied(css);
    } catch {
      // Not allowed here: it is chosen, so that the keys can copy it
      if (ref.current !== null) getSelection()?.selectAllChildren(ref.current);
    }
  };
  return (
    <section className={s['part']} aria-label="CSS">
      <h3 className={s['title']}>CSS</h3>
      <pre
        ref={ref}
        className={s['css']}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- what is too wide is scrolled with the keys
        tabIndex={0}
        aria-label="CSS"
        role="group"
      >
        {css}
      </pre>
      <Button
        size="s"
        onClick={() => {
          void copy();
        }}
      >
        <CopyIcon />
        {words.copyCss}
      </Button>
      <span role="status">{copied === css ? <Muted>{words.copied}</Muted> : null}</span>
    </section>
  );
}

/** What is chosen, to be read: its place, its size, how far two things are from each other, and the look as CSS. */
export function InspectPanel({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const read = commands.read();
  if (read === undefined)
    return (
      <div className={s['part']}>
        <Muted>{words.inspectHelp}</Muted>
      </div>
    );
  const { box, shape, inside, css, gaps } = read;
  const turn: readonly Fact[] =
    shape === undefined || shape.rotation === 0 ? [] : [[words.rotation, shape.rotation, '°']];
  return (
    <>
      <section className={s['part']} aria-label={words.place}>
        <h3 className={s['title']}>{words.place}</h3>
        <Facts
          facts={[
            [words.x, box.x],
            [words.y, box.y],
            [words.width, box.width],
            [words.height, box.height],
            ...turn,
          ]}
        />
        {inside === undefined ? null : (
          <Facts
            facts={[
              [words.insideX, inside.x],
              [words.insideY, inside.y],
            ]}
          />
        )}
      </section>
      {gaps === undefined ? null : (
        <section className={s['part']} aria-label={words.distances}>
          <h3 className={s['title']}>{words.distances}</h3>
          {gaps.length === 0 ? (
            <Muted>{words.noGap}</Muted>
          ) : (
            <Facts facts={gaps.map(({ side, length }) => [words.gapSides[side], length])} />
          )}
        </section>
      )}
      {css === undefined ? null : <Css css={css} words={words} />}
    </>
  );
}
