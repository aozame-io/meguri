/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  findingsOf,
  resultOf,
  sayFinding,
  TESTS,
  waitingFor,
  type Item,
  type Kind,
  type Project,
} from '@meguri-dev/project';
import { Badge, Empty, Link, Table } from '@najimu/ui/preact';

import type { PartProps } from './projectProgress';
import type { ProjectViewWords } from './projectViewWords';

import s from './project.module.css';

type OpeningProps = PartProps & {
  /** Opens the file of it, at its row where that is a table. Nothing when the file is gone. */
  onOpen: (item: Item) => (() => void) | undefined;
};
type ItemLinkProps = { item: Item; text: string; onOpen: OpeningProps['onOpen'] };
function ItemLink({ item, text, onOpen }: ItemLinkProps) {
  const open = onOpen(item);
  if (open === undefined) return <>{text}</>;
  return (
    <Link
      href="#"
      onClick={(event: { preventDefault: () => void }) => {
        event.preventDefault();
        open();
      }}
    >
      {text}
    </Link>
  );
}
/** What is missing or late, with its place. */
export function ToMend({ project, words, onOpen }: OpeningProps) {
  const findings = findingsOf(project);
  if (findings.length === 0)
    return <Empty title={words.nothingToMend}>{words.nothingToMendText}</Empty>;
  return (
    <Table label={words.problem} compact>
      <thead>
        <tr>
          <th scope="col">{words.number}</th>
          <th scope="col">{words.what}</th>
          <th scope="col">{words.problem}</th>
          <th scope="col">{words.place}</th>
        </tr>
      </thead>
      <tbody>
        {findings.map((finding) => {
          const { id, title, path, line } = finding.item;
          return (
            <tr key={`${finding.kind} ${id} ${path} ${String(line)}`}>
              <th scope="row" className={s['number']}>
                {id}
              </th>
              <td>{title}</td>
              <td>{sayFinding(finding, words)}</td>
              <td>
                <ItemLink item={finding.item} text={`${path}:${String(line)}`} onOpen={onOpen} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

const STEPS = ['BD', 'DD', ...TESTS] as const;
/** How many of the tests went well, and how many did not. */
function Results({ items, words }: { items: readonly Item[]; words: ProjectViewWords }) {
  const of = (wanted: ReturnType<typeof resultOf>): number =>
    items.filter((item) => resultOf(item) === wanted).length;
  // Those that are left out are no work that is still to be done
  const [ok, ng, held, aside] = [of('ok'), of('ng'), of('held'), of('aside')];
  const rest = items.length - ok - ng - held - aside;
  return (
    <span className={s['results']} title={items.map(({ id }) => id).join(', ')}>
      {ok === 0 ? null : <Badge tone="success">{`OK ${String(ok)}`}</Badge>}
      {ng === 0 ? null : <Badge tone="danger">{`NG ${String(ng)}`}</Badge>}
      {held === 0 ? null : <Badge tone="warning">{`${words.held} ${String(held)}`}</Badge>}
      {rest === 0 ? null : <Badge>{`${words.notRun} ${String(rest)}`}</Badge>}
    </span>
  );
}
/** The gaps that are told of: a design, and a test of the whole. The others may well be empty. */
const isGap = (kind: Kind, found: Project['traces'][number]['found']): boolean =>
  kind === 'BD' ||
  (kind === 'ST' && found.AT === undefined) ||
  (kind === 'AT' && found.ST === undefined);
/** What was made of each requirement, up to the tests of the whole. */
export function Links({ project, words, onOpen }: OpeningProps) {
  const waiting = new Set(waitingFor(project));
  if (project.traces.length === 0)
    return <Empty title={words.noRequirements}>{words.noRequirementsText}</Empty>;
  return (
    <Table label={words.links} compact>
      <thead>
        <tr>
          <th scope="col">{words.kinds.REQ}</th>
          {STEPS.map((kind) => (
            <th key={kind} scope="col">
              {words.kinds[kind]}
              {waiting.has(kind) ? `（${words.notBegun}）` : ''}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {project.traces.map(({ requirement, found }) => (
          <tr key={`${requirement.id} ${String(requirement.line)}`}>
            <th scope="row" className={s['requirement']}>
              <span className={s['number']}>
                <ItemLink item={requirement} text={requirement.id} onOpen={onOpen} />
              </span>{' '}
              {requirement.title}
            </th>
            {STEPS.map((kind) => {
              const items = found[kind];
              if (items === undefined)
                return (
                  <td key={kind}>
                    {!waiting.has(kind) && isGap(kind, found) ? (
                      <Badge tone="warning">{words.none}</Badge>
                    ) : null}
                  </td>
                );
              return (
                <td key={kind}>
                  {kind === 'BD' || kind === 'DD' ? (
                    <span className={s['number']}>
                      {items.map((item, i) => (
                        <span key={`${item.path} ${String(item.line)}`}>
                          {i === 0 ? '' : ' '}
                          <ItemLink item={item} text={item.id} onOpen={onOpen} />
                        </span>
                      ))}
                    </span>
                  ) : (
                    <Results items={items} words={words} />
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/** The results of the tests, and the bugs that were found. */
export function Quality({ project, words }: PartProps) {
  const { tests, issues, size } = project;
  const each = (count: number): string =>
    size === undefined || count === 0
      ? String(count)
      : `${String(count)}（${words.perSize((count / size).toFixed(1))}）`;
  const bugs = issues.filter(({ row }) => row?.at('種類') === 'バグ');
  return (
    <>
      <Table label={words.quality} compact>
        <thead>
          <tr>
            <th scope="col">{words.test}</th>
            <th scope="col">{words.all}</th>
            <th scope="col">OK</th>
            <th scope="col">NG</th>
            <th scope="col">{words.held}</th>
            <th scope="col">{words.notRun}</th>
            <th scope="col">{words.bugs}</th>
          </tr>
        </thead>
        <tbody>
          {TESTS.map((kind) => {
            const { all, ok, ng, held, open } = tests[kind];
            // The table of the issues names the steps in Japanese, whatever the reader reads
            const found = bugs.filter(({ row }) => row?.at('見つけた工程') === STEP_NAMES[kind]);
            return (
              <tr key={kind}>
                <th scope="row">{words.kinds[kind]}</th>
                <td>{each(all)}</td>
                <td>{ok}</td>
                <td>{ng === 0 ? 0 : <Badge tone="danger">{String(ng)}</Badge>}</td>
                <td>{held}</td>
                <td>{open}</td>
                <td>{each(found.length)}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {size === undefined ? <p className={s['hint']}>{words.aboutSize}</p> : null}
    </>
  );
}
const STEP_NAMES = { UT: '単体テスト', IT: '結合テスト', ST: '総合テスト', AT: '受け入れテスト' };
