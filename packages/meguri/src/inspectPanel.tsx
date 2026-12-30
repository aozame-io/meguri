/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';
import { COLOR_WAYS } from '@meguri-dev/core/internal';

import { CopyIcon } from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import { Button, Choice, Disclosure, Heading, Muted } from '#najimu-ui';

import { ComparePart } from './comparePart';
import { ChooseRow } from './fields';
import { HandPart, ReadyList } from './handPart';
import type { DiagramWords } from './words';

import s from './inspect.module.css';

type InspectProps = { editor: Editor; commands: Commands; words: DiagramWords };
type InspectPanelProps = InspectProps & {
  /** Whether the app says what it is compared with. That comes first then. */
  isCompared: boolean;
};
type Read = NonNullable<ReturnType<Commands['read']>>;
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
function Css({ css, editor, commands, words }: InspectProps & { css: string }) {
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
      <Heading level={3} className={s['title']}>
        CSS
      </Heading>
      <ChooseRow
        label={words.colorsAs}
        value={editor.state().colorWay}
        options={COLOR_WAYS.map((way) => [way, words.colorWays[way]] as const)}
        onChange={(way) => commands.writeColors(way)}
      />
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
export function InspectPanel({ isCompared, ...props }: InspectPanelProps) {
  const { commands, words } = props;
  useEffect(() => {
    commands.showNotes(true);
    return () => commands.showNotes(false);
  }, [commands]);
  const read = commands.read();
  return (
    <>
      {isCompared ? <ComparePart {...props} isGiven /> : null}
      {isCompared && read !== undefined ? (
        // The changes are what it is open for
        <div className={s['part']}>
          <Disclosure title={words.inspect} level={3}>
            <Chosen {...props} read={read} />
          </Disclosure>
        </div>
      ) : null}
      {isCompared || read === undefined ? null : <Chosen {...props} read={read} />}
      {read === undefined && !isCompared ? (
        <div className={s['part']}>
          <Muted>{words.inspectHelp}</Muted>
        </div>
      ) : null}
      {read === undefined ? <ReadyList {...props} /> : null}
      {isCompared ? null : <ComparePart {...props} />}
    </>
  );
}

function Chosen({ read, ...props }: InspectProps & { read: Read }) {
  const { editor, commands, words } = props;
  const { box, shape, inside, css, gaps } = read;
  const isMeasured = commands.isMeasured();
  const turn: readonly Fact[] =
    shape === undefined || shape.rotation === 0 ? [] : [[words.rotation, shape.rotation, '°']];
  return (
    <>
      <section className={s['part']} aria-label={words.place}>
        <Heading level={3} className={s['title']}>
          {words.place}
        </Heading>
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
          <Heading level={3} className={s['title']}>
            {words.distances}
          </Heading>
          {gaps.length === 0 ? (
            <Muted>{words.noGap}</Muted>
          ) : (
            <Facts facts={gaps.map(({ side, length }) => [words.gapSides[side], length])} />
          )}
          {isMeasured === undefined || editor.state().fixed ? null : (
            <Choice
              type="checkbox"
              checked={isMeasured}
              onChange={(on: boolean) => commands.keepMeasure(on)}
            >
              {words.keepMeasure}
            </Choice>
          )}
        </section>
      )}
      {shape === undefined ? null : <HandPart key={shape.id} {...props} shape={shape} />}
      {css === undefined ? null : <Css {...props} css={css} />}
    </>
  );
}
