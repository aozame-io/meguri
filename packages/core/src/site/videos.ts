/** The videos of a built page. */
import type { Rule } from '../editor/placeRules';
import type { Shape } from '../model';
import type { Element } from './elements';
import { isBoxy } from './look';
import type { Pictures } from './pictures';

/** What it is played from and how, without how it stands. Nothing where it can only be drawn. */
export function videoOf(
  shape: Shape,
  { files, name, isPressed }: { files: Pictures; name: string; isPressed: boolean },
): Element | undefined {
  const { film, image, crop, small } = shape;
  if (film === undefined || crop !== undefined || small !== undefined || !isBoxy(shape))
    return undefined;
  const src = files.file(film.src, name);
  if (src === undefined || src === '') return undefined;
  const isAsked = film.waits === true || film.sounds === true;
  return {
    tag: 'video',
    attrs: {
      src,
      poster: image === undefined ? undefined : files.file(image, name),
      playsinline: true,
      // What is pressed does something else, and may hold nothing else to press
      controls: (isAsked && !isPressed) || undefined,
      autoplay: !isAsked || undefined,
      muted: film.sounds !== true || undefined,
      loop: film.once !== true || undefined,
    },
  };
}
export const fittingOf = ({ image, fit }: Shape): Rule[] =>
  image === undefined ? [['object-fit', fit ?? 'contain']] : [];
/** All over a shape, behind what is on it. */
export const BEHIND: readonly Rule[] = [
  ['position', 'absolute'],
  ['inset', '0'],
  ['z-index', '-1'],
  ['width', '100%'],
  ['height', '100%'],
  ['border-radius', 'inherit'],
];
