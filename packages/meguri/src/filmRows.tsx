/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { FilmAct, ThingId } from '@meguri-dev/core';
import { FILM_ACTS, LONGEST_FILM } from '@meguri-dev/core/internal';

import { ChooseRow, NumberRow } from './fields';
import type { DiagramWords } from './words';

/** The videos on a screen. */
export type Films = readonly { readonly id: ThingId; readonly name: string }[];
/** As far as other players go on with one press, in milliseconds. */
const SKIPPED = 10_000;

type FilmProps = {
  deed: FilmAct;
  films: Films;
  words: DiagramWords;
  set: (deed: FilmAct, group?: string) => void;
};
/** What is done with which video. */
export function FilmRows({ deed, films, words, set }: FilmProps) {
  const { how, time = 0, film } = deed;
  return (
    <>
      <ChooseRow
        label={words.filmAct}
        value={how}
        options={FILM_ACTS.map((one) => [one, words.filmActs[one]] as const)}
        onChange={(next) =>
          set({
            does: 'film',
            how: next,
            film,
            ...(next === 'to' ? { time: 0 } : next === 'by' ? { time: SKIPPED } : {}),
          })
        }
      />
      {how === 'to' || how === 'by' ? (
        <NumberRow
          label={how === 'to' ? words.triggerMoment : words.filmBy}
          value={time / 1000}
          min={how === 'to' ? 0 : -LONGEST_FILM / 1000}
          max={LONGEST_FILM / 1000}
          step={0.1}
          unit="s"
          onChange={(next) => set({ ...deed, time: Math.round(next * 1000) }, 'film time')}
        />
      ) : null}
      {films.length < 2 ? null : (
        <ChooseRow
          label={words.film}
          value={films.find(({ id }) => id === film)?.id ?? ''}
          options={[['', words.filmAll], ...films.map(({ id, name }) => [id, name] as const)]}
          onChange={(next) => set({ ...deed, film: films.find(({ id }) => id === next)?.id })}
        />
      )}
    </>
  );
}
