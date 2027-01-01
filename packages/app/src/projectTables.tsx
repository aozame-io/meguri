/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { findingsOf, sayFinding, TESTS } from '@meguri-dev/project';
import { Badge, Empty, Table } from '@najimu/ui/preact';

import { ItemLink, type OpeningProps } from './projectItem';
import type { PartProps } from './projectProgress';

import s from './project.module.css';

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
