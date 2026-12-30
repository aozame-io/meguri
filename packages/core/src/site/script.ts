/** The script of a page: first what happens on its screens, one line for each, and below how that is done. */
import { easeRule } from '../ease';
import type { Passage } from '../passage';
import type { Move } from '../play/moves';
import { padButton } from '../play/pads';
import { scriptOfTerm, workedOut } from '../term';
import type { Check, Setting } from '../trigger';
import type { Happening, SiteAct } from './events';
import type { Memory } from './memory';
import { PARTS, type PartName } from './scriptParts';

/** Something that happens on a screen, by the ids that the elements have in the page. */
export type Wired = {
  readonly screen: string;
  readonly at: string;
  readonly doing: Happening;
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
const keyOf = (name: string): string =>
  /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(name) ? name : said(name);
/** As somebody would write it: names without quotes, and what is short on one line. */
const objectOf = (values: Readonly<Record<string, unknown>>): string => {
  const parts = Object.entries(values).flatMap(([name, value]) =>
    value === undefined ? [] : [`${keyOf(name)}: ${said(value)}`],
  );
  return parts.length === 0 ? '' : `{ ${parts.join(', ')} }`;
};

/** Things that are on both screens do not move to their new places there: the screens fade into each other. */
const wayOf = ({ as }: Passage): string => (as === 'morph' ? 'fade' : as);
const passageOf = (passage: Passage | undefined, at: string): string =>
  passage === undefined
    ? ''
    : objectOf({
        as: wayOf(passage),
        from: passage.side,
        time: passage.time,
        ease:
          passage.ease === undefined || passage.ease === 'out' ? undefined : easeRule(passage.ease),
        shade: passage.shade === 'none' ? 'transparent' : passage.shade,
        keeps: passage.keeps,
        below: passage.side === 'under' ? at : undefined,
      });

/** The names of the elements, by the ids of their shapes. */
type Names = (id: string) => string | undefined;

/** A property of an object, by any name. */
const at = (object: string, name: string): string =>
  /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(name) ? `${object}.${name}` : `${object}[${said(name)}]`;
/** A sum or a condition in the script. What nothing changes is written as it is. */
const termOf = (term: string, memory: Memory, object: string): string | undefined =>
  scriptOfTerm(term, (leaf) => {
    if ('worth' in leaf) return said(leaf.worth);
    return memory.isLive(leaf.style)
      ? at(object, memory.nameOf(leaf.style))
      : said(memory.worthOf(leaf.style) ?? null);
  });
const WAYS = { is: '===', isNot: '!==', more: '>', less: '<' } as const;
/** A check as it is asked in the script, of `state` or of what that was before something changed it. */
function askedOf(check: Check, memory: Memory, object: string): string {
  if ('term' in check) {
    // What is no condition always holds
    const isOne = typeof workedOut(check.term, memory.worthOf) === 'boolean';
    return (isOne ? termOf(check.term, memory, object) : undefined) ?? 'true';
  }
  const { style, how, than } = check;
  const now = at(object, memory.nameOf(style));
  if (typeof than !== 'boolean') return `${now} ${WAYS[how]} ${said(than)}`;
  return (how === 'is') === than ? now : `!${now}`;
}
function setOf(setting: Setting, memory: Memory): string | undefined {
  if (setting.does === 'mode') {
    const mode = memory.modeName(setting.mode);
    return mode === undefined ? undefined : `changeMode(${said(mode)})`;
  }
  const name = memory.nameOf(setting.style);
  const now = at('state', name);
  const worth = memory.state[name];
  const put = (value: string): string => `set({ ${keyOf(name)}: ${value} })`;
  if (setting.does === 'turn') return typeof worth === 'boolean' ? put(`!${now}`) : undefined;
  if (setting.does === 'set')
    return typeof setting.to === typeof worth ? put(said(setting.to)) : undefined;
  if (setting.does === 'work') {
    // The kinds of the styles stay, so what is worth something at first always is
    const first = workedOut(setting.term, memory.worthOf);
    const text = termOf(setting.term, memory, 'state');
    if (typeof first !== typeof worth || text === undefined) return undefined;
    if (typeof first !== 'number') return put(text);
    const isWhole = !/[/.]/u.test(text.replaceAll('state.', '')) && Number.isInteger(first);
    const sum = isWhole ? text : `Number((${text}).toFixed(6))`;
    return put(text.includes('-') ? `Math.max(0, ${sum})` : sum);
  }
  if (typeof worth !== 'number') return undefined;
  const { by } = setting;
  const sum = `${now} ${by < 0 ? '-' : '+'} ${String(Math.abs(by))}`;
  // 0.1 and 0.2 are 0.3
  const exact =
    Number.isInteger(by) && Number.isInteger(worth) ? sum : `Number((${sum}).toFixed(6))`;
  return put(by < 0 ? `Math.max(0, ${exact})` : exact);
}

type Told = {
  readonly nameOf: Names;
  readonly memory: Memory;
};
function actOf(act: SiteAct, { memory, nameOf }: Told): string | undefined {
  if ('back' in act) return 'back()';
  if ('become' in act) return `become(${said(act.become.of)}, ${said(act.become.is)})`;
  if ('visit' in act) return `window.open(${said(act.visit)}, '_blank', 'noopener')`;
  if ('film' in act) {
    const { how, time, film } = act.film;
    const video = film === undefined ? undefined : nameOf(film);
    const parts = [video ?? null, how, ...(time === undefined ? [] : [time])];
    return `direct(${parts.map(said).join(', ')})`;
  }
  return 'set' in act ? setOf(act.set, memory) : undefined;
}
function goOf({ to, passage }: Move, from: string, { nameOf }: Told): string | undefined {
  const name = nameOf(to);
  if (name === undefined) return undefined;
  if (passage?.as === 'scroll') return `bringIntoSight(${said(name)})`;
  const how = passageOf(passage, from);
  return `go(${said(name)}${how === '' ? '' : `, ${how}`})`;
}
/** What happens, as a function without arguments. */
function functionOf({ at: from, doing }: Wired, told: Told): string | undefined {
  const { memory } = told;
  const steps = doing.steps.flatMap(({ does, when }) => {
    const act = actOf(does, told);
    return act === undefined ? [] : [{ act, when, isSet: 'set' in does }];
  });
  const all = doing.ways.flatMap(({ does, when, choice }) => {
    const act = goOf(does, from, told);
    return act === undefined ? [] : [{ act, when, choice }];
  });
  const free = all.filter(({ when }) => when === undefined);
  const list = free.map(({ act, choice }) => `[${said(choice)}, () => ${act}]`).join(', ');
  const asking = { act: `choose(${said(from)}, [${list}])`, when: undefined };
  const ways = free.length < 2 ? all : [...all.filter(({ when }) => when), asking];
  // All checks are asked of what there was before the press
  const set = steps.findIndex(({ isSet }) => isSet);
  const isLate = set !== -1 && [...steps.slice(set + 1), ...ways].some(({ when }) => when);
  const asked = (check: Check): string => askedOf(check, memory, isLate ? 'was' : 'state');
  const [first, second, ...others] = ways;
  const [only] = steps;
  const isEither = second !== undefined && second.when === undefined && others.length === 0;
  if (steps.length === 0 && first?.when !== undefined && isEither)
    return `() => (${asked(first.when)} ? ${first.act} : ${second.act})`;
  const lines = [
    ...(isLate ? ['const was = { ...state };'] : []),
    ...steps.map(({ act, when }) => `${when === undefined ? '' : `if (${asked(when)}) `}${act};`),
    ...ways.map(({ act, when }, i) =>
      [i === 0 ? '' : 'else ', when === undefined ? '' : `if (${asked(when)}) `, act, ';'].join(''),
    ),
  ];
  if (lines.length === 0) return undefined;
  const alone = lines.length === 1 ? (first ?? only) : undefined;
  if (alone === undefined || alone.when !== undefined) return `() => { ${lines.join(' ')} }`;
  return alone.act === 'back()' ? 'back' : `() => ${alone.act}`;
}
/** The line that says it, and what of the parts below it needs. */
function lineOf(wired: Wired, told: Told): { line: string; parts: PartName[] } | undefined {
  const { screen, at: from, doing } = wired;
  const act = functionOf(wired, told);
  if (act === undefined) return undefined;
  const uses = (
    ['bringIntoSight', 'become', 'set', 'changeMode', 'direct', 'choose'] as const
  ).filter((name) => act.includes(`${name}(`));
  const { trigger } = doing;
  const call = (name: PartName, first: string, ...more: unknown[]) => ({
    line: `${name}(${[first, ...more].map(said).join(', ')}, ${act});`,
    parts: [...uses, name],
  });
  if (doing.isQuiet === true)
    return call('onMouse', from, trigger?.on === 'leave' ? 'pointerleave' : 'pointerenter');
  if (trigger === undefined) return call('onPress', from);
  if (trigger.on === 'key') {
    const button = padButton(trigger.key);
    return button === undefined
      ? call('onKey', screen, trigger.key)
      : call('onPad', screen, button);
  }
  if (trigger.on === 'wait') return call('onWait', screen, trigger.time);
  if (trigger.on === 'moment') return call('onVideo', from, trigger.time);
  if (trigger.on === 'end') return call('onVideo', from, null);
  if (trigger.on === 'drag') return call('onDrag', from);
  if (trigger.on === 'hover') return call('whileOver', from);
  if (trigger.on === 'hold') return call('whilePressed', from);
  const events = { enter: 'pointerenter', leave: 'pointerleave', down: 'pointerdown' } as const;
  return call('onPointer', from, trigger.on === 'up' ? 'pointerup' : events[trigger.on]);
}

type Script = Told & {
  readonly first: string;
  /** Each screen as its element is called, and as people call it. */
  readonly screens: readonly { readonly name: string; readonly title: string }[];
  readonly wired: readonly Wired[];
};
/** What is remembered, as it is at first. */
function memoryLines({ state, modes, mode }: Memory, used: ReadonlySet<PartName>): string[] {
  const known = Object.keys(state).length > 0 || mode !== undefined;
  if (!known || !used.has('set')) return [];
  return [
    '// What the screens remember. Elements with `data-words` say it, and those with `data-shown` are seen by it',
    `const state = ${objectOf(state) || '{}'};`,
    ...(mode === undefined || !used.has('changeMode')
      ? []
      : [
          `let mode = ${said(mode)};`,
          'const modes = {',
          ...modes.map(([name, values]) => `  ${keyOf(name)}: ${objectOf(values) || '{}'},`),
          '};',
        ]),
    '',
  ];
}
export function scriptOf({ first, screens, wired, nameOf, memory }: Script): string {
  const used = new Set<PartName>(['base']);
  const blocks = screens.flatMap(({ name, title }) => {
    const lines = wired.flatMap((one) => {
      const made = one.screen === name ? lineOf(one, { nameOf, memory }) : undefined;
      made?.parts.forEach((part) => {
        used.add(part);
      });
      return made === undefined ? [] : [made.line];
    });
    // On one line, and without an end of the script where that stands in a page
    const heading = title.replaceAll(/\s+/gu, ' ').replaceAll(/<(?=\S)/gu, '< ');
    return lines.length === 0 ? [] : [`// ${heading}`, ...lines, ''];
  });
  if (used.has('changeMode')) used.add('set');
  const parts = Object.entries(PARTS).flatMap(([name, text]) =>
    [...used].some((one) => one === name) ? [text.trim(), ''] : [],
  );
  return [
    ...memoryLines(memory, used),
    ...(blocks.length === 0
      ? []
      : ['// What happens on the screens', '', ...blocks, '// How it is done', '']),
    ...parts,
    '// `#name` at the end of the address begins with that screen',
    `begin(${said(first)});`,
    '',
  ].join('\n');
}
