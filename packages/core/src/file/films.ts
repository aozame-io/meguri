/** Videos in a file: in the style of a cell, under words of our own that diagrams.net keeps, and in the form of our own. */
import { FILM_ADDRESS, FILM_WAYS, filmWith, type Film } from '../film';
import type { Find } from './find';
import { flag, partsOf, wrong, type Read } from './values';

const FILM = 'meguriVideo';
const WAYS = 'meguriVideoWay';
const IN_STYLE = /^data:(?<type>video\/[\w.+-]+),(?<data>[\w+/=]+)$/u;

const waysOf = (has: (way: (typeof FILM_WAYS)[number]) => boolean) =>
  Object.fromEntries(FILM_WAYS.map((way) => [way, has(way)]));

/** As with pictures, one on another server is not fetched. */
export function filmOf(find: Find): Film | undefined {
  const found = IN_STYLE.exec(find(FILM) ?? '')?.groups;
  if (found === undefined) return undefined;
  const words = find(WAYS)?.split(',') ?? [];
  const src = `data:${found['type'] ?? ''};base64,${found['data'] ?? ''}`;
  return filmWith(
    { src },
    waysOf((way) => words.includes(way)),
  );
}
export const filmIn = (film: Film | undefined): Record<string, string | undefined> => ({
  // `;` ends a value in a style
  [FILM]: film?.src.replace(';base64,', ','),
  [WAYS]: film && (FILM_WAYS.filter((way) => film[way] === true).join(',') || undefined),
});

/** `address` gives the video by the name that it has in the file. */
export const readFilm =
  (address: Read<string | undefined>): Read<Film> =>
  (value, at) => {
    const { need, get } = partsOf(value, at);
    const src = need('src', address) ?? '';
    if (!FILM_ADDRESS.test(src)) throw wrong(`${at}.src`, 'a video as a data: address');
    return filmWith(
      { src },
      waysOf((way) => get(way, flag, false)),
    );
  };
