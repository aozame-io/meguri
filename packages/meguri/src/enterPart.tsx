/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Thing } from '@meguri-dev/core';
import { ENTRANCES, plain } from '@meguri-dev/core/internal';

import { ArrowDownIcon, ArrowUpIcon } from '#icons';
import { Choice, Tool, ToolButton } from '#najimu-ui';

import { kindNameOf } from './describe';
import { ChooseRow } from './fields';
import type { PanelProps } from './formatParts';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type EnterProps = { commands: Commands; words: DiagramWords };

/** When the chosen things come up while the slide is shown, and how. */
export function EnterPart({ commands, words }: EnterProps) {
  const now = commands.entering();
  if (now === undefined) return null;
  const { as, turn, turns, together } = now;
  return (
    <section className={s['part']} aria-label={words.entrance}>
      <h3 className={s['title']}>{words.entrance}</h3>
      <ChooseRow
        label={words.entersAs}
        value={as ?? 'mixed'}
        options={[
          ...(as === undefined ? [['mixed', words.entersMixed] as const] : []),
          ['none', words.entrances.none],
          ...ENTRANCES.map((way) => [way, words.entrances[way]] as const),
        ]}
        onChange={(to) => {
          if (to !== 'mixed') commands.enter(ENTRANCES.find((way) => way === to));
        }}
      />
      {turn === undefined ? null : (
        <>
          <div className={s['row']}>
            <span className={s['name']}>{words.entersAt(turn, turns)}</span>
            <ToolButton
              icon={<ArrowUpIcon />}
              label={words.enterEarlier}
              disabled={turn === 1}
              onClick={() => commands.enterEarlier(1)}
            />
            <ToolButton
              icon={<ArrowDownIcon />}
              label={words.enterLater}
              disabled={turn === turns}
              onClick={() => commands.enterEarlier(-1)}
            />
          </div>
          <Choice
            type="checkbox"
            checked={together}
            disabled={!together && turn === 1}
            onChange={(on: boolean) => commands.enterTogether(on)}
          >
            {words.entersTogether}
          </Choice>
        </>
      )}
    </section>
  );
}

const nameOf = (thing: Thing, words: DiagramWords): string => {
  const text = plain(thing.text).replaceAll(/\s+/gu, ' ').trim();
  return thing.name ?? (text === '' ? kindNameOf(thing, words) : text);
};
/** What comes up on the slide, in its order, while nothing is chosen. A press chooses it. */
export function TurnsPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const turns = commands.turns();
  if (turns.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.entrance}>
      <h3 className={s['title']}>{words.entrance}</h3>
      <ol className={s['layers']}>
        {turns.map((things, i) => (
          <li key={things.map(({ id }) => id).join(' ')} className={s['layer']}>
            <Tool
              className={s['layer-name']}
              onClick={() => editor.select(things.map(({ id }) => id))}
            >
              {`${String(i + 1)}. ${things.map((thing) => nameOf(thing, words)).join(', ')}`}
            </Tool>
          </li>
        ))}
      </ol>
    </section>
  );
}
