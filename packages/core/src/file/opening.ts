/** The animation of a page in a file. diagrams.net has it as JSON on the outermost cell, with the same steps as in a link. */
import { isRaw, jsonIn, listIn, rawIn, type Raw } from '../loose';
import type { Opening } from '../opening';
import { stepsOf, withSteps } from './actions';
import { flag, partsOf, string, type Read } from './values';
import { onOutermost, type XmlElement } from './xml';

const ANIMATION = 'animation';

const allIn = (element: XmlElement | undefined): Raw =>
  element === undefined || element.name === 'mxCell' ? {} : rawIn(jsonIn(element.attrs[ANIMATION]));

export function openingIn(around: XmlElement | undefined): Opening | undefined {
  const { steps, loop, enabled } = rawIn(allIn(around)[ANIMATION]);
  const known = (listIn(steps) ?? []).filter(isRaw);
  if (known.length === 0) return undefined;
  return {
    link: withSteps('', known),
    ...(loop === false ? { once: true } : {}),
    ...(enabled === false ? { off: true } : {}),
  };
}
const isSame = (one: Opening | undefined, other: Opening | undefined): boolean =>
  one?.link === other?.link && one?.once === other?.once && one?.off === other?.off;

export function withOpeningIn(element: XmlElement, opening: Opening | undefined): XmlElement {
  if (isSame(openingIn(element), opening)) return element;
  if (opening === undefined) return onOutermost(element, ANIMATION, undefined);
  const all = allIn(element);
  const { loop: _loop, enabled: _enabled, ...rest } = rawIn(all[ANIMATION]);
  const animation = {
    ...rest,
    ...(opening.once === true ? { loop: false } : {}),
    ...(opening.off === true ? { enabled: false } : {}),
    steps: stepsOf(opening.link) ?? [],
  };
  return onOutermost(element, ANIMATION, JSON.stringify({ ...all, animation }));
}

/** Nothing where no step is written. */
export const readOpening: Read<Opening | undefined> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const link = need('link', string);
  if ((stepsOf(link) ?? []).length === 0) return undefined;
  return {
    link,
    ...(get('once', flag, false) ? { once: true } : {}),
    ...(get('off', flag, false) ? { off: true } : {}),
  };
};
