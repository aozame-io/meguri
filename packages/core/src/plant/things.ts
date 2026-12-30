/** Class, object, entity, use case, component and deployment diagrams of PlantUML. They share their words, and can be mixed. */
import { readLines } from '../written/lines';
import { drafting, type Sketch, type SketchEdge, type SketchLook } from '../written/sketch';
import { formOf, HOLDERS, isClass, KINDS, toldKind } from './kinds';
import { LINK, linkIn } from './links';
import { members, type Members } from './members';
import { TARGET, targetIn } from './names';
import { lookIn, PASSED, saidIn } from './text';

type One = {
  kind: string | undefined;
  label: string;
  signs: string[];
  readonly members: Members;
  look: SketchLook;
};
const TAIL = String.raw`(?<signs>(?: ?<<.*?>>| ?\$[\p{L}\p{N}_-]+)*)(?: ?\[\[[^\]]*\]\])?(?: ?(?<color>#[^\s{#]+))?(?: ?##\S*)?(?: ?(?<moreSigns><<.*?>>))?`;
const DECLARED = new RegExp(
  String.raw`^(?<kind>${KINDS})\/? (?<name>${TARGET})(?<generic> ?<(?!<)[^{]*?>(?!>))?(?<earlySigns>(?: ?<<.*?>>)*)(?: as (?<alias>${TARGET}))? ?${TAIL}(?: extends (?<parents>[^{]+?))?(?: implements (?<roles>[^{]+?))?(?: ?(?<laterColor>#[^\s{]+))? ?(?:(?<open>\{)(?<inner>[^}]*)(?<close>\})?)?$`,
  'iu',
);
const ALONE = new RegExp(
  String.raw`^(?<name>\[[^\][]+\]|\(\) ?(?:"[^"]*"|\S+)|\((?!\*\))[^()]+\)\/?|:[^:]+:\/?|"[^"]*"(?= as [[(:]))(?: as (?<alias>${TARGET}))? ?${TAIL}$`,
  'u',
);
const HOLDER = new RegExp(
  String.raw`^(?<kind>${HOLDERS}) ?(?<name>"[^"]*"|\[[^\]]*\]|[^{"#<]*?)(?: as (?<alias>${TARGET}))? ?${TAIL} ?\{(?<close>\})?$`,
  'iu',
);
const RELATION = new RegExp(
  String.raw`^(?<from>${TARGET}|\([^(),]+, ?[^(),]+\)) ?(?<startLabel>"[^"]*")? ?${LINK} ?(?<endLabel>"[^"]*")? ?(?<to>${TARGET}|\([^(),]+, ?[^(),]+\))(?: ?<<.*?>>)?(?: ?#\S+)?(?: ?: ?(?<label>.*))?$`,
  'iu',
);
const signsIn = (text = ''): string[] =>
  [...text.matchAll(/<<(?<sign>.*?)>>/gu)].map(({ groups }) =>
    saidIn((groups?.['sign'] ?? '').replace(/^\([^)]*\) ?/u, '')),
  );
const listed = (names = ''): string[] => names.split(',').map((name) => name.trim());

export function readThings(text: string): Sketch {
  const draft = drafting();
  const known = new Map<string, One>();
  /** Long names that something has a short one for. */
  const aliases = new Map<string, string>();
  /** What the braces that are open are of. */
  const open: ('group' | 'nothing' | One)[] = [];
  let last: string | undefined;
  let notes = 0;

  /** `pack.A` is the `A` that was made in `pack`. */
  const inHolder = (id: string): string => {
    const { holder, own = '' } = /^(?<holder>.+)\.(?<own>[^.]+)$/u.exec(id)?.groups ?? {};
    const isThere = known.has(own) && draft.nodes.get(own)?.group === holder;
    return holder !== undefined && isThere ? own : id;
  };
  const one = (written: string, kind?: string, label?: string): string => {
    const target = targetIn(written);
    const id = aliases.get(target.id) ?? inHolder(target.id);
    if (draft.groups.has(id)) return id;
    draft.node(id);
    const before = known.get(id);
    if (before === undefined)
      known.set(id, {
        kind: kind ?? target.kind,
        label: label ?? target.label,
        signs: [],
        members: members(),
        look: {},
      });
    else {
      before.kind = kind ?? before.kind ?? target.kind;
      before.label = label ?? before.label;
    }
    last = id;
    return id;
  };
  const declare = (kind: string | undefined, name: string, alias?: string): string => {
    if (alias === undefined) return one(name, kind);
    const [long, short] = [targetIn(name), targetIn(alias)];
    // Either of them can be the longer one: `"Long name" as L` and `L as "Long name"`
    const isTurned = alias.startsWith('"');
    const [id, label] = isTurned ? [long.id, short.label] : [short.id, long.label];
    aliases.set(isTurned ? short.id : long.id, id);
    return one(id, kind ?? long.kind ?? short.kind, label);
  };
  const join = (from: string, to: string, what: Partial<SketchEdge> = {}): void => {
    draft.edges.push({ from, to, label: '', start: 'none', end: 'none', ...what });
  };
  const note = (label: string, name?: string): string => {
    notes += 1;
    const id = name ?? `note ${String(notes)}`;
    draft.node(id, { label: saidIn(label), shape: 'note' });
    return id;
  };
  const DOTS = { look: { dash: [3, 3] } };
  /** `(A, B)` is the line between the two. */
  const endsOf = (written: string): string[] => {
    const pair = /^\((?<both>[^()]+,[^()]+)\)$/u.exec(written)?.groups?.['both'];
    return pair === undefined ? [one(written)] : listed(pair).map((name) => one(name));
  };

  readLines(text, [
    [
      /^(?<line>.*)$/u,
      ({ line = '' }) => {
        const current = open.at(-1);
        if (typeof current !== 'object') return false;
        const isEnd = line.endsWith('}') && !/\{\w+\}$/u.test(line);
        // A row of a map can lead to something
        const { key, to } =
          (current.kind === 'map' && /^(?<key>.+?) ?\*-+> ?(?<to>.+)$/u.exec(line)?.groups) || {};
        if (key !== undefined && to !== undefined) {
          const own = last;
          current.members.add(key);
          const [id] = [...known].find(([, made]) => made === current) ?? [];
          if (id !== undefined) join(id, one(to), { start: 'diamond', end: 'open' });
          last = own;
          return true;
        }
        current.members.add(isEnd ? line.slice(0, -1).trim() : line);
        if (isEnd) open.pop();
        return true;
      },
    ],
    [
      /^(?<way>left to right|top to bottom) direction$/iu,
      ({ way = '' }) => draft.turn(way.startsWith('l') ? 'right' : 'down'),
    ],
    [/^together ?\{$/iu, () => open.push('nothing')],
    [
      /^\}$/u,
      () => {
        const closed = open.pop();
        if (closed === undefined) return null;
        return closed === 'group' ? draft.closeGroup() : true;
      },
    ],
    [
      HOLDER,
      ({ kind = '', name = '', alias, color, close }) => {
        const long = targetIn(name.trim());
        const id = alias === undefined ? long.id : targetIn(alias).id;
        if (alias !== undefined) aliases.set(long.id, id);
        draft.openGroup(id === '' ? `${kind} ${String(draft.groups.size)}` : id, long.label, {
          look: lookIn(color),
        });
        known.delete(id);
        if (close === undefined) open.push('group');
        else draft.closeGroup();
      },
    ],
    [
      DECLARED,
      (found) => {
        const { kind = '', name = '', alias, generic = '', signs, moreSigns, color } = found;
        const word = kind.toLowerCase().replace(' class', '');
        const id = declare(word, name, alias);
        const made = known.get(id);
        if (made === undefined) return null;
        made.label += generic.trim();
        made.signs.push(...signsIn(found['earlySigns']), ...signsIn(signs), ...signsIn(moreSigns));
        made.look = { ...made.look, ...lookIn(color ?? found['laterColor']) };
        const inherits = (names: string | undefined, look: SketchLook): void => {
          if (names === undefined) return;
          listed(names).forEach((parent) => {
            join(one(parent, look.dash === undefined ? undefined : 'interface'), id, {
              start: 'blockHollow',
              look,
            });
          });
          last = id;
        };
        inherits(found['parents'], {});
        inherits(found['roles'], { dash: [3, 3] });
        (found['inner'] ?? '').split(';').forEach((member) => {
          made.members.add(member.trim());
        });
        if (found['open'] !== undefined && found['close'] === undefined) open.push(made);
        return true;
      },
    ],
    [
      ALONE,
      ({ name = '', alias, signs, color }) => {
        const made = known.get(declare(undefined, name, alias));
        made?.signs.push(...signsIn(signs));
        if (made !== undefined) made.look = { ...made.look, ...lookIn(color) };
      },
    ],
    [
      RELATION,
      (found) => {
        const [starts, ends] = [endsOf(found['from'] ?? ''), endsOf(found['to'] ?? '')];
        starts.forEach((from) => {
          ends.forEach((to) => {
            draft.edges.push({ from, to, ...linkIn(found) });
          });
        });
      },
    ],
    [
      /^note "(?<said>[^"]*)" as (?<name>\S+)(?: #\S+)?$/iu,
      ({ said = '', name = '' }) => note(said, name),
    ],
    [
      /^note as (?<name>[^\s:]+)(?: #\S+)? : (?<said>.*)$/iu,
      ({ said = '', name = '' }) => note(said, name),
    ],
    [
      /^note (?:(?:left|right|top|bottom) )?on link(?: ?#\S+)? ?: ?(?<said>.*)$/iu,
      ({ said = '' }) => {
        const line = draft.edges.pop();
        if (line === undefined) return null;
        const label = [line.label, saidIn(said)].filter((words) => words !== '').join('\n');
        return draft.edges.push({ ...line, label });
      },
    ],
    [
      new RegExp(
        String.raw`^note (?:left|right|top|bottom)(?: of (?<of>${TARGET}))?(?: ?#\S+)? ?: ?(?<said>.*)$`,
        'iu',
      ),
      ({ of, said = '' }) => {
        const id = of === undefined ? last : one(of);
        if (id === undefined) return null;
        join(note(said), id, DOTS);
        return true;
      },
    ],
    [PASSED, () => undefined],
    [
      new RegExp(String.raw`^(?<name>${TARGET}) ?: ?(?<member>.+)$`, 'u'),
      ({ name = '', member = '' }) => known.get(one(name))?.members.add(member),
    ],
  ]);

  const all = [...known.values()];
  const hasClasses =
    all.some(({ kind, members: own }) => own.rows().length > 0 || kind === 'class') ||
    !all.some(({ kind }) => kind !== undefined && !isClass(kind));
  known.forEach(({ kind, label, signs, members: own, look }, id) => {
    // A note that lines go to
    if (draft.nodes.get(id)?.shape === 'note') return;
    const rows = own.rows();
    const isBox = rows.length > 0 || (hasClasses && isClass(kind ?? 'class'));
    const told = isBox ? [toldKind(kind ?? ''), ...signs] : signs;
    const heads = told.flatMap((sign) => (sign === undefined ? [] : [`«${sign}»`]));
    const what = isBox ? { shape: 'swimlane', rows } : formOf(kind ?? '');
    draft.node(id, { ...what, label: [...heads, label].join('\n'), look });
  });
  return draft.finish();
}
