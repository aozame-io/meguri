/** The words of git graphs: `commit id: "a" tag: "v1"`, and which branch each commit is on. */
import { labelOf } from '../written/words';
import type { Range, Statement } from './kind';
import { foundIn, linesOf } from './lines';

const HEADER = /^gitGraph(?:\s*(?<way>LR|TB|BT)\s*)?:?(?!\S)/u;
/** The settings above the diagram can name the first branch. */
const MAIN = /\bmainBranchName["']?\s*:\s*["']?(?<name>[^\s"',}]+)/u;
const TEXT = String.raw`"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'`;
const NAME = String.raw`${TEXT}|\w(?:[-./\w]*[-\w])?`;
const COMMIT = /^(?<word>commit|cherry-pick)(?![-./\w])(?<rest>.*)$/dsu;
const MERGE = new RegExp(String.raw`^merge\s+(?<name>${NAME})(?<rest>.*)$`, 'dsu');
const BRANCH = new RegExp(
  String.raw`^branch\s+(?<name>${NAME})(?:\s+order:\s*(?<order>\d+))?$`,
  'du',
);
const GO = new RegExp(String.raw`^(?:checkout|switch)\s+(?<name>${NAME})$`, 'du');
const PART = new RegExp(
  String.raw`(?<key>id|msg|tag|parent):\s*(?<text>${TEXT})|type:\s*(?<type>NORMAL|REVERSE|HIGHLIGHT)|(?<own>${TEXT})`,
  'dgu',
);
/** A name that needs no quotes. */
export const PLAIN =
  /^(?!(?:commit|cherry-pick|merge|branch|checkout|switch|title|NORMAL|REVERSE|HIGHLIGHT|LR|TB|BT)(?![-./\w]))\w(?:[-./\w]*[-\w])?$/u;
/** Commits and branches do not share their names. */
export const OF_COMMIT = 'commit\n';

type Commit = {
  readonly at: number;
  readonly id: string | undefined;
  readonly label: string;
  readonly tags: readonly string[];
  readonly type: string;
  readonly branch: string;
  readonly parents: readonly number[];
};
const said = (text = ''): string =>
  text === '' ? '' : labelOf(text.replaceAll(/\\(?<sign>.)/gu, '$<sign>'));

type Branch = {
  readonly at?: number;
  readonly order: number;
  /** Its newest commit. */
  readonly last: number | undefined;
};
type Graph = {
  readonly way: string;
  readonly says: Statement[];
  readonly commits: readonly Commit[];
  readonly branches: ReadonlyMap<string, Branch>;
  readonly title: { readonly at: number; readonly label: string } | undefined;
};
export function graphIn(text: string): Graph {
  const { head, lines, wrong } = linesOf(text, HEADER);
  const way = HEADER.exec(head.said)?.groups?.['way'] ?? 'LR';
  const first = MAIN.exec(text.slice(0, head.at[0]))?.groups?.['name'] ?? 'main';
  const says: Statement[] = [{ at: head.at }];
  const commits: Commit[] = [];
  const branches = new Map<string, Branch>([[first, { order: 0, last: undefined }]]);
  let current = first;
  let title: Graph['title'];
  const lastOf = (name: string): number | undefined => branches.get(name)?.last;
  const commit = (
    one: Omit<Commit, 'branch' | 'parents'>,
    others: readonly (number | undefined)[],
  ): void => {
    const parents = [lastOf(current), ...others].filter((parent) => parent !== undefined);
    commits.push({ ...one, branch: current, parents });
    branches.set(current, { order: 0, ...branches.get(current), last: commits.length - 1 });
  };
  lines.forEach((line) => {
    const [start, end] = line.at;
    const named = foundIn(line, /^title\s+(?<label>\S.*)$/du);
    if (named !== undefined) {
      title = { at: says.length, label: labelOf(named.words['label'] ?? '') };
      says.push({ at: line.at, words: { label: named.at('label') } });
      return;
    }
    const branch = foundIn(line, BRANCH);
    if (branch !== undefined) {
      const name = said(branch.words['name']);
      if (branches.has(name)) throw wrong(line);
      const order = Number(branch.words['order'] ?? 0);
      branches.set(name, { at: says.length, order, last: lastOf(current) });
      current = name;
      says.push({ at: line.at, name, words: { name: branch.at('name') } });
      return;
    }
    const go = foundIn(line, GO);
    if (go !== undefined) {
      const name = said(go.words['name']);
      if (!branches.has(name)) throw wrong(line);
      current = name;
      says.push({ at: line.at, refs: [{ at: go.at('name'), name }], least: 1 });
      return;
    }
    const merge = foundIn(line, MERGE);
    const found = merge ?? foundIn(line, COMMIT);
    if (found === undefined) throw wrong(line);
    const [from] =
      merge === undefined ? [start + (found.words['word'] ?? '').length] : [merge.at('name')[1]];
    const rest = text.slice(from, end);
    if (rest.replaceAll(PART, '').trim() !== '') throw wrong(line);
    const isPick = found.words['word'] === 'cherry-pick';
    const parts = new Map<string, { text: string; at: Range }>();
    const tags: string[] = [];
    let type = '';
    [...rest.matchAll(PART)].forEach(({ groups, indices }) => {
      const key = groups?.['key'] ?? (groups?.['own'] === undefined ? 'type' : 'msg');
      const [a = 0, b = 0] = indices?.groups?.['text'] ?? indices?.groups?.['own'] ?? [];
      const words = said(groups?.['text'] ?? groups?.['own']);
      if (key === 'type') type = groups?.['type'] ?? '';
      else parts.set(key, { text: words, at: [from + a, from + b] });
      if (key === 'tag') tags.push(words);
    });
    const [id, msg, tag] = [parts.get('id'), parts.get('msg'), parts.get('tag')];
    const at = says.length;
    if (isPick) {
      const source = commits.findLastIndex((one) => one.id === id?.text);
      if (id === undefined || source === -1 || commits[source]?.branch === current)
        throw wrong(line);
      commit(
        {
          at,
          id: undefined,
          label: '',
          tags: tags.length === 0 ? [`cherry-pick:${id.text}`] : tags,
          type: 'PICK',
        },
        [source],
      );
      says.push({
        at: line.at,
        isNode: true,
        refs: [{ at: id.at, name: `${OF_COMMIT}${id.text}` }],
        least: 1,
        words: tags.length < 2 ? { tag: tag?.at ?? [end, end] } : {},
      });
      return;
    }
    const other = merge === undefined ? undefined : said(merge.words['name']);
    if (other !== undefined && (other === current || lastOf(other) === undefined))
      throw wrong(line);
    const empty: Range = [end, end];
    commit(
      {
        at,
        id: id?.text,
        label: id?.text ?? msg?.text ?? '',
        tags,
        type: merge === undefined ? type : `MERGE ${type}`,
      },
      other === undefined ? [] : [lastOf(other)],
    );
    says.push({
      at: line.at,
      isNode: true,
      ...(id === undefined ? {} : { name: `${OF_COMMIT}${id.text}` }),
      ...(other === undefined || merge === undefined
        ? {}
        : { refs: [{ at: merge.at('name'), name: other }], least: 1 }),
      words: {
        ...(id === undefined ? { label: msg?.at ?? empty } : { name: id.at }),
        ...(tags.length < 2 ? { tag: tag?.at ?? empty } : {}),
      },
    });
  });
  return { way, says, commits, branches, title };
}
