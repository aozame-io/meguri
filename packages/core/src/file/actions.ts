/**
 * Links that do something in the drawing instead of leading away from it. They are written as diagrams.net has them:
 * `data:action/json,` and a list of actions. What is not known here stays in the link, and is passed over.
 */
import { ThingId, sure } from '../brands';
import type { Box } from '../canvas/geometry';
import { isRaw, isText, jsonIn, listIn, numberIn, rawIn, wordIn, type Raw } from '../loose';

/** The things an action is for: by their ids, where `*` is all, by the layers they are in, and by their tags, without some. */
export type Aim = {
  readonly cells: readonly string[];
  readonly layers: readonly string[];
  readonly tags: readonly string[];
  /** One of the tags is enough. Else a thing has all of them. */
  readonly isAnyTag: boolean;
  readonly excludeCells: readonly string[];
};
type Aimed = { readonly aim: Aim };
/** How long it takes, in milliseconds. */
type Lasting = { readonly time: number };
type Doing =
  | (Aimed & { readonly does: 'toggle' | 'show' | 'hide' | 'select' })
  /** Of all that have tags, only these are seen. */
  | { readonly does: 'only'; readonly tags: readonly string[] }
  | (Aimed & Lasting & { readonly does: 'fadeIn' | 'fadeOut' })
  | (Aimed & Lasting & { readonly does: 'opacity'; readonly opacity: number })
  | (Aimed & { readonly does: 'style'; readonly key: string; readonly value: string })
  | (Aimed & {
      readonly does: 'toggleStyle';
      readonly key: string;
      readonly value: string | undefined;
      readonly standard: string;
    })
  | (Aimed & Lasting & { readonly does: 'highlight'; readonly color: string; opacity: number })
  | (Aimed & Lasting & { readonly does: 'scroll' })
  | (Lasting & { readonly does: 'viewbox'; readonly box: Box })
  | (Lasting & { readonly does: 'wait' })
  | { readonly does: 'page'; readonly by: 1 | -1 }
  | { readonly does: 'open'; readonly link: string };
export type Action = Doing & {
  /** It begins together with the one before it. */
  readonly isAtOnce?: true;
};

const ACTIONS = 'data:action/json,';
/** A file comes from anybody: no more than so many, and none takes longer. */
const MOST = 500;
const LONGEST = 60_000;
/** What diagrams.net takes when nothing is said. */
const FADE = 400;
const GLOW = 1000;
const GLOWING = '#00ff00';

const texts = (value: unknown): readonly string[] => (listIn(value) ?? []).filter(isText);
const timeIn = (value: unknown, standard: number): number =>
  Math.min(LONGEST, Math.max(0, numberIn(value, standard)));
const shareIn = (value: unknown, standard: number): number =>
  Math.min(1, Math.max(0, numberIn(value, standard)));
const colorIn = (value: unknown): string =>
  isText(value) && /^#[\da-f]{3,8}$|^[a-z]+$/iu.test(value) ? value : GLOWING;

const aimIn = ({ cells, layers, tags, tagsMatch, excludeCells }: Raw): Aim => ({
  cells: texts(cells),
  layers: texts(layers),
  tags: texts(tags),
  isAnyTag: tagsMatch === 'or',
  excludeCells: texts(excludeCells),
});
const byTag = (tag: string): Aim => ({ ...aimIn({}), tags: [tag] });
const smooth = (given: Raw): number => (given['smooth'] === true ? FADE : 0);

type Reading = (given: Raw) => readonly Doing[];
const plain =
  (does: 'toggle' | 'show' | 'hide' | 'select'): Reading =>
  (given) => [{ does, aim: aimIn(given) }];
const fading =
  (does: 'fadeIn' | 'fadeOut', standard = FADE): Reading =>
  (given) => [{ does, aim: aimIn(given), time: timeIn(given['delay'], standard) }];
const opacity =
  (standard: number): Reading =>
  (given) => {
    const wanted = numberIn(given['value'] ?? given['opacity'], 1);
    // Both a share and a percentage are met
    const share = shareIn(wanted > 1 ? wanted / 100 : wanted, 1);
    const time = timeIn(given['delay'], standard);
    return [{ does: 'opacity', aim: aimIn(given), opacity: share, time }];
  };

/** What each action of a file is here. */
const READINGS: ReadonlyMap<string, Reading> = new Map<string, Reading>([
  ['toggle', plain('toggle')],
  ['show', plain('show')],
  ['hide', plain('hide')],
  ['select', plain('select')],
  ['fadeIn', fading('fadeIn')],
  ['fadeOut', fading('fadeOut')],
  // Other ways to come and to go: they end the same
  ['wipeIn', fading('fadeIn', 900)],
  ['wipeOut', fading('fadeOut', 900)],
  ['popIn', fading('fadeIn', 900)],
  ['popOut', fading('fadeOut', 900)],
  ['opacity', opacity(0)],
  ['fadeTo', opacity(FADE)],
  [
    'style',
    (given) => {
      const [key, value] = [wordIn(given['key']), wordIn(given['value'])];
      return key === undefined || value === undefined
        ? []
        : [{ does: 'style', aim: aimIn(given), key, value }];
    },
  ],
  [
    'toggleStyle',
    (given) => {
      const key = wordIn(given['key']);
      const standard = wordIn(given['defaultValue']) ?? '0';
      const value = wordIn(given['value']);
      return key === undefined
        ? []
        : [{ does: 'toggleStyle', aim: aimIn(given), key, value, standard }];
    },
  ],
  [
    'highlight',
    (given) => [
      {
        does: 'highlight',
        aim: aimIn(given),
        color: colorIn(given['color']),
        opacity: shareIn(numberIn(given['opacity'], 100) / 100, 1),
        time: timeIn(given['duration'], GLOW),
      },
    ],
  ],
  ['scroll', (given) => [{ does: 'scroll', aim: aimIn(given), time: smooth(given) }]],
  [
    'viewbox',
    (given) => {
      const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((key) =>
        numberIn(given[key], 0),
      );
      if (x === undefined || y === undefined || width === undefined || height === undefined)
        return [];
      if (width <= 0 || height <= 0) return [];
      return [{ does: 'viewbox', box: { x, y, width, height }, time: smooth(given) }];
    },
  ],
  [
    'tags',
    ({ toggle, hidden, visible }) => [
      ...texts(toggle).map((tag): Doing => ({ does: 'toggle', aim: byTag(tag) })),
      ...texts(hidden).map((tag): Doing => ({ does: 'hide', aim: byTag(tag) })),
      ...(texts(visible).length === 0 ? [] : [{ does: 'only', tags: texts(visible) } as const]),
    ],
  ],
]);

function doingsIn(name: string, given: unknown): readonly Doing[] {
  if (name === 'open') return isText(given) ? [{ does: 'open', link: given }] : [];
  if (name === 'wait') {
    const time = timeIn(given, 0);
    return time === 0 ? [] : [{ does: 'wait', time }];
  }
  if (name === 'page')
    return given === 'next' || given === 'previous'
      ? [{ does: 'page', by: given === 'next' ? 1 : -1 }]
      : [];
  return isRaw(given) ? (READINGS.get(name)?.(given) ?? []) : [];
}

function actionsIn(one: unknown): readonly Action[] {
  if (!isRaw(one)) return [];
  const found = Object.entries(one).flatMap(([name, given]) => doingsIn(name, given));
  const isAtOnce = one['immediate'] === true;
  return isAtOnce ? found.map((doing) => ({ ...({ isAtOnce } as const), ...doing })) : found;
}

/** What the link says, with all that is not known here; nothing for any other link. */
function saidIn(link: string): (Raw & { actions: readonly unknown[] }) | undefined {
  if (!link.startsWith(ACTIONS)) return undefined;
  const all = rawIn(jsonIn(link.slice(ACTIONS.length)));
  const actions = listIn(all['actions']);
  return actions && { ...all, actions };
}

/** The actions of the link; nothing for any other link, and for one with none that is known. */
export function actionsOf(link: string): readonly Action[] | undefined {
  const actions = saidIn(link)
    ?.actions.slice(0, MOST)
    .flatMap((one) => actionsIn(one));
  return actions?.some(({ does }) => does !== 'wait') === true ? actions : undefined;
}

const mapped = (raw: Raw, to: (entry: readonly [string, unknown]) => unknown): Raw =>
  Object.fromEntries(Object.entries(raw).map((entry) => [entry[0], to(entry)]));

/** One action as it is in the file, to be edited. */
export type Step = Raw;
export const stepsOf = (link: string): readonly Step[] | undefined =>
  saidIn(link)?.actions.filter(isRaw);
/** The link with other actions, and all else that it says. */
export const withSteps = (link: string, actions: readonly Step[]): string =>
  `${ACTIONS}${JSON.stringify({ ...saidIn(link), actions })}`;
const NAMING = new Set(['cells', 'layers', 'excludeCells']);
/** The link for a copy of what it was for: the things in it have other ids there. */
export function forCopies(link: string, idOf: (id: ThingId) => string): string {
  const steps = stepsOf(link);
  if (steps === undefined) return link;
  const renamed = steps.map((step) =>
    mapped(step, ([, given]) =>
      isRaw(given)
        ? mapped(given, ([name, ids]) =>
            NAMING.has(name) && Array.isArray(ids)
              ? ids.map((id: unknown) => (isText(id) ? idOf(sure(ThingId, id)) : id))
              : ids,
          )
        : given,
    ),
  );
  return withSteps(link, renamed);
}
/** The link that shows all that have the tag, or hides them again. */
export const toToggle = (tag: string): string => withSteps('', [{ toggle: { tags: [tag] } }]);
