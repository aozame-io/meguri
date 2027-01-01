/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  DIRECT,
  isGap,
  isOpen,
  matrixOf,
  resultsOf,
  STEPS,
  waitingFor,
  type Item,
  type Kind,
  type Trace,
} from '@meguri-dev/project';
import { LinkIcon } from '@najimu/icons/preact';
import {
  Badge,
  Button,
  Empty,
  IconButton,
  Notice,
  SegmentedControl,
  Switch,
  Table,
} from '@najimu/ui/preact';
import { drawXlsx, saveFile } from 'meguri/preact';

import { useState } from '#jsx';

import { ItemLink } from './projectItem';
import { LinkingDialog } from './projectLinking';
import type { ScheduleProps } from './projectSchedule';
import type { NotWritten } from './projectTable';
import { Tree } from './projectTree';
import type { ProjectViewWords } from './projectViewWords';

import s from './project.module.css';

/** How many of the tests went well, and how many did not. */
function Results({ items, words }: { items: readonly Item[]; words: ProjectViewWords }) {
  const { ok, ng, held, open } = resultsOf(items);
  return (
    <span className={s['results']}>
      {ok === 0 ? null : <Badge tone="success">{`OK ${String(ok)}`}</Badge>}
      {ng === 0 ? null : <Badge tone="danger">{`NG ${String(ng)}`}</Badge>}
      {held === 0 ? null : <Badge tone="warning">{`${words.held} ${String(held)}`}</Badge>}
      {open === 0 ? null : <Badge>{`${words.notRun} ${String(open)}`}</Badge>}
    </span>
  );
}

type Place = { readonly id: string; readonly kind: Kind };
type CellProps = Pick<ScheduleProps, 'words' | 'onOpen'> & {
  trace: Trace;
  kind: Kind;
  isWaiting: boolean;
  onShow: () => void;
};
/** What belongs to a requirement at a step: designs by their numbers, tests by their results. */
function Cell({ trace, kind, isWaiting, words, onOpen, onShow }: CellProps) {
  const { requirement, found } = trace;
  const items = found[kind];
  const name = words.linksOf(requirement.id, words.kinds[kind]);
  if (items !== undefined && kind !== 'BD' && kind !== 'DD')
    return (
      <Button emphasis="quiet" size="s" aria-label={name} title={name} onClick={onShow}>
        <Results items={items} words={words} />
      </Button>
    );
  return (
    <span className={s['linked']}>
      {items === undefined ? null : (
        <span className={s['results']}>
          {' '}
          {items.map((item) => (
            <span
              key={`${item.path} ${String(item.line)}`}
              className={s['number']}
              title={item.title}
            >
              <ItemLink item={item} text={item.id} onOpen={onOpen} />
            </span>
          ))}
        </span>
      )}
      {!isWaiting && isGap(kind, trace) ? <Badge tone="warning">{words.none}</Badge> : null}
      {!isWaiting && DIRECT.includes(kind) ? (
        <IconButton
          icon={<LinkIcon />}
          size="s"
          label={words.link(requirement.id, words.kinds[kind])}
          onClick={onShow}
        />
      ) : null}
    </span>
  );
}

/** The table from the requirements to the tests, which links them, and the same as trees. */
export function Matrix({ project, words, onOpen, fileOf, onChanged }: ScheduleProps) {
  const [form, setForm] = useState<'table' | 'tree'>('table');
  const [isOnlyOpen, setIsOnlyOpen] = useState(false);
  const [shown, setShown] = useState<Place | undefined>(undefined);
  const [failed, setFailed] = useState<NotWritten | undefined>(undefined);
  const waiting = new Set(waitingFor(project));
  if (project.traces.length === 0)
    return <Empty title={words.noRequirements}>{words.noRequirementsText}</Empty>;
  const traces = isOnlyOpen ? project.traces.filter(isOpen) : project.traces;
  const trace = shown && project.traces.find(({ requirement }) => requirement.id === shown.id);
  const save = async (): Promise<void> => {
    // All that is in sight, so that a filter does for the file too
    const table = matrixOf({ ...project, traces }, words);
    const file = await drawXlsx({ name: words.matrix, ...table, kept: 2 });
    await saveFile(file, `${project.name === '' ? '' : `${project.name} `}RTM ${project.day}.xlsx`);
  };
  return (
    <>
      <div className={s['tools']}>
        <SegmentedControl
          label={words.views}
          value={form}
          onChange={setForm}
          items={[
            { id: 'table', title: words.asTable },
            { id: 'tree', title: words.asTree },
          ]}
        />
        <Switch checked={isOnlyOpen} onChange={setIsOnlyOpen}>
          {words.onlyOpen}
        </Switch>
        <Button className={s['last']} onClick={() => void save()}>
          {words.toExcel}
        </Button>
      </div>
      {failed === undefined ? null : (
        <Notice tone="danger" alert onClose={() => setFailed(undefined)}>
          {words.notLinked[failed]}
        </Notice>
      )}
      {traces.length === 0 ? <Empty title={words.nothingOpen} /> : null}
      {traces.length > 0 && form === 'tree' ? (
        <div className={s['trees']}>
          {traces.map((one) => (
            <Tree
              key={`${one.requirement.id} ${String(one.requirement.line)}`}
              project={project}
              trace={one}
              words={words}
              onOpen={onOpen}
            />
          ))}
        </div>
      ) : null}
      {traces.length > 0 && form === 'table' ? (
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
            {traces.map((one) => {
              const { requirement } = one;
              return (
                <tr key={`${requirement.id} ${String(requirement.line)}`}>
                  <th scope="row" className={s['requirement']}>
                    <span className={s['number']}>
                      <ItemLink item={requirement} text={requirement.id} onOpen={onOpen} />
                    </span>{' '}
                    {requirement.title}
                  </th>
                  {STEPS.map((kind) => (
                    <td key={kind}>
                      <Cell
                        trace={one}
                        kind={kind}
                        isWaiting={waiting.has(kind)}
                        words={words}
                        onOpen={onOpen}
                        onShow={() => setShown({ id: requirement.id, kind })}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : null}
      {shown === undefined || trace === undefined ? null : (
        <LinkingDialog
          project={project}
          trace={trace}
          kind={shown.kind}
          words={words}
          onOpen={onOpen}
          fileOf={fileOf}
          onDone={(problem, isWritten) => {
            setShown(undefined);
            setFailed(problem);
            if (isWritten) onChanged();
          }}
        />
      )}
    </>
  );
}
