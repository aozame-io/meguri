/** Statements about looks and links in the kinds of Mermaid text that have one statement in each line. */
import type { Grammar } from './lineGrammar';
import { nameAfter, type Renames } from './renames';
import { restyledText, styleChanges, type Saying } from './saying';

const ABOUT =
  /^(?<word>class|cssClass|style|click|link|callback)\s+(?<names>"[^"]*"|[^\s,]+(?:\s*,\s*[^\s,]+)*)(?<rest>\s[\s\S]*)$/u;
const listed = (names: string): string[] =>
  names
    .replaceAll('"', '')
    .split(',')
    .map((name) => name.trim());

export function lineLooks(
  { standard, token }: Grammar,
  said: readonly string[],
  was: Saying,
  now: Saying,
  renames: Renames,
) {
  const wasHere = new Set([...was.nodes.keys(), ...was.groups.keys()]);
  const isHere = (id: string): boolean => now.nodes.has(id) || now.groups.has(id);
  const changesOf = (id: string): Map<string, string> => {
    const node = now.nodes.get(id);
    const before = node && standard(node);
    return node === undefined || before === undefined
      ? new Map<string, string>()
      : styleChanges(was.nodes.get(id)?.look ?? before, node.look);
  };
  /** The last statement about the look of each: another one before it would not count. */
  const last = new Map(
    said.flatMap((line) => {
      const { word, names = '' } = ABOUT.exec(line)?.groups ?? {};
      return word === 'style'
        ? listed(names).map((id) => [nameAfter(renames, id), line] as const)
        : [];
    }),
  );
  const done = new Set<string>();
  return {
    /** A statement about looks without those that are gone, or nothing when none is left. */
    look(line: string, raw: string): string | undefined {
      const { word = '', names = '', rest = '' } = ABOUT.exec(line)?.groups ?? {};
      if (word === '') return raw;
      const old = listed(names);
      const left = old
        .map((id) => nameAfter(renames, id))
        .filter((id) => !wasHere.has(id) || isHere(id));
      const [id] = left;
      if (id === undefined) return undefined;
      if (word === 'style' && left.length === 1 && last.get(id) === line && !done.has(id)) {
        const changes = changesOf(id);
        done.add(id);
        if (changes.size > 0) return `style ${token(id)} ${restyledText(rest, changes)}`;
      }
      if (left.join(',') === old.join(',')) return raw;
      const all = left.join(',');
      return `${word} ${names.startsWith('"') ? `"${all}"` : left.map(token).join(',')}${rest}`;
    },
    /** What no statement said yet. */
    added: (): string[] =>
      [...now.nodes.keys()].flatMap((id) => {
        const changes = changesOf(id);
        // A name in quotes cannot stand there
        return done.has(id) || changes.size === 0 || token(id) !== id
          ? []
          : [`style ${token(id)} ${restyledText('', changes)}`];
      }),
  };
}
