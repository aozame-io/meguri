/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor, Thing } from '@meguri-dev/core';
import { plain } from '@meguri-dev/core/internal';

import { Button, Heading, Tool } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './panel.module.css';

type LegibleProps = { commands: Commands; words: DiagramWords };
const said = (ratio: number): string => (Math.floor(ratio * 10) / 10).toFixed(1);

/** How well the chosen texts stand out from what is behind them. */
export function ContrastRow({ commands, words }: LegibleProps) {
  const now = commands.legible();
  if (now === undefined) return null;
  return (
    <>
      <div className={s['row']}>
        <span className={s['name']}>{words.contrast}</span>
        <span>
          {said(now.ratio)} · {words.contrastIs[now.level]}
        </span>
      </div>
      {now.level === 'low' ? (
        <Button onClick={() => commands.makeLegible()}>{words.makeLegible}</Button>
      ) : null}
    </>
  );
}

/** The first line of what it says. */
const textOf = (thing: Thing): string =>
  thing.kind === 'layer' ? '' : (plain(thing.text).trim().split('\n')[0] ?? '').slice(0, 40);

/** More would only be a long list. */
const SHOWN = 20;
/** The texts of the page that are hard to read. Not there while there are none. */
export function FaintPart({ editor, commands, words }: LegibleProps & { editor: Editor }) {
  const all = commands.faintTexts();
  if (all.length === 0) return null;
  const things = new Map(editor.page().things.map((thing) => [thing.id, thing] as const));
  return (
    <section className={s['part']} aria-label={words.faintTexts}>
      <Heading level={3} className={s['title']}>
        {words.faintTexts}
      </Heading>
      <ul className={s['problems']}>
        {all.slice(0, SHOWN).map(({ id, ratio }) => {
          const thing = things.get(id);
          return thing === undefined ? null : (
            <li key={id}>
              <Tool
                className={s['problem']}
                onClick={() => {
                  editor.select([id]);
                  commands.show();
                }}
              >
                {words.faintText(textOf(thing), said(ratio))}
              </Tool>
            </li>
          );
        })}
      </ul>
      <Button onClick={() => commands.makeLegible(all.map(({ id }) => id))}>
        {words.makeAllLegible}
      </Button>
    </section>
  );
}
