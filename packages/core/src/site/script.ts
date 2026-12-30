/** The script of a page: first what happens on its screens, one line for each, and below how that is done. */
import type { Passage } from '../passage';
import type { Doing } from '../play/doings';
import { PARTS, type PartName } from './scriptParts';

/** Something that happens on a screen, by the ids that the elements have in the page. */
export type Wired = {
  readonly screen: string;
  readonly at: string;
  readonly doing: Doing;
};
/** A value in the script. It may stand in a page too, where nothing in it can end that. */
const said = (value: unknown): string => {
  const text = JSON.stringify(value).replaceAll('<', String.raw`\u003C`);
  return typeof value === 'string'
    ? `'${text
        .slice(1, -1)
        .replaceAll(String.raw`\"`, '"')
        .replaceAll("'", String.raw`\'`)}'`
    : text;
};
/** As somebody would write it: names without quotes, and what is short on one line. */
const objectOf = (values: Readonly<Record<string, unknown>>): string => {
  const parts = Object.entries(values).flatMap(([name, value]) =>
    value === undefined ? [] : [`${name}: ${said(value)}`],
  );
  return parts.length === 0 ? '' : `{ ${parts.join(', ')} }`;
};

const EASES = {
  out: undefined,
  in: 'ease-in',
  both: 'ease-in-out',
  even: 'linear',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;
/** Things that are on both screens do not move to their new places there: the screens fade into each other. */
const wayOf = ({ as }: Passage): string => (as === 'morph' ? 'fade' : as);
const passageOf = (passage: Passage | undefined, at: string): string =>
  passage === undefined
    ? ''
    : objectOf({
        as: wayOf(passage),
        from: passage.side,
        time: passage.time,
        ease: EASES[passage.ease ?? 'out'],
        shade: passage.shade === 'none' ? 'transparent' : passage.shade,
        keeps: passage.keeps,
        below: passage.side === 'under' ? at : undefined,
      });

/** The names of the elements, by the ids of their shapes. */
type Names = (id: string) => string | undefined;

function actsOf({ at, doing }: Wired, nameOf: Names): string[] {
  return doing.does.flatMap((act): string[] => {
    if ('back' in act) return ['back()'];
    if ('visit' in act) return [`window.open(${said(act.visit)}, '_blank', 'noopener')`];
    if ('set' in act) return [];
    const { to, passage } = act.go;
    const name = nameOf(to);
    if (name === undefined) return [];
    if (passage?.as === 'scroll') return [`bringIntoSight(${said(name)})`];
    const how = passageOf(passage, at);
    return [`go(${said(name)}${how === '' ? '' : `, ${how}`})`];
  });
}
/** The line that says it, and what of the parts below it needs. */
function lineOf(wired: Wired, nameOf: Names): { line: string; parts: PartName[] } | undefined {
  const { screen, at, doing } = wired;
  const acts = actsOf(wired, nameOf);
  if (acts.length === 0) return undefined;
  const act =
    acts.length === 1
      ? acts[0] === 'back()'
        ? 'back'
        : `() => ${acts[0] ?? ''}`
      : `() => { ${acts.join('; ')}; }`;
  const uses: PartName[] = acts.some((one) => one.startsWith('bringIntoSight('))
    ? ['bringIntoSight']
    : [];
  const { trigger } = doing;
  const call = (name: PartName, first: string, ...more: unknown[]) => ({
    line: `${name}(${[first, ...more].map(said).join(', ')}, ${act});`,
    parts: [...uses, name],
  });
  if (trigger === undefined) return call('onPress', at);
  if (trigger.on === 'key') return call('onKey', screen, trigger.key);
  if (trigger.on === 'wait') return call('onWait', screen, trigger.time);
  if (trigger.on === 'drag') return call('onDrag', at);
  if (trigger.on === 'hover') return call('whileOver', at);
  if (trigger.on === 'hold') return call('whilePressed', at);
  const events = { enter: 'pointerenter', leave: 'pointerleave', down: 'pointerdown' } as const;
  return call('onPointer', at, trigger.on === 'up' ? 'pointerup' : events[trigger.on]);
}

type Told = {
  readonly first: string;
  /** Each screen as its element is called, and as people call it. */
  readonly screens: readonly { readonly name: string; readonly title: string }[];
  readonly wired: readonly Wired[];
  readonly nameOf: Names;
};
export function scriptOf({ first, screens, wired, nameOf }: Told): string {
  const used = new Set<PartName>(['base']);
  const blocks = screens.flatMap(({ name, title }) => {
    const lines = wired.flatMap((one) => {
      const made = one.screen === name ? lineOf(one, nameOf) : undefined;
      made?.parts.forEach((part) => {
        used.add(part);
      });
      return made === undefined ? [] : [made.line];
    });
    // On one line, and without an end of the script where that stands in a page
    const heading = title.replaceAll(/\s+/gu, ' ').replaceAll(/<(?=\S)/gu, '< ');
    return lines.length === 0 ? [] : [`// ${heading}`, ...lines, ''];
  });
  const parts = Object.entries(PARTS).flatMap(([name, text]) =>
    [...used].some((one) => one === name) ? [text.trim(), ''] : [],
  );
  return [
    ...(blocks.length === 0
      ? []
      : ['// What happens on the screens', '', ...blocks, '// How it is done', '']),
    ...parts,
    '// `#name` at the end of the address begins with that screen',
    `begin(${said(first)});`,
    '',
  ].join('\n');
}
