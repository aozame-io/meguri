/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { DIRECT, type Item, type Kind, type Trace } from '@meguri-dev/project';
import { Button, Checkbox, Dialog, DialogActions, SearchField } from '@najimu/ui/preact';

import { useState } from '#jsx';

import { ItemLink, type OpeningProps } from './projectItem';
import { linkAll } from './projectLinks';
import type { ScheduleProps } from './projectSchedule';
import { tried, type NotWritten } from './projectTable';

import s from './project.module.css';

/** From so many on, they can be searched. */
const MANY = 8;
type LinkingDialogProps = OpeningProps &
  Pick<ScheduleProps, 'fileOf'> & {
    trace: Trace;
    kind: Kind;
    /** `isWritten`: the files may say something else now. */
    onDone: (problem: NotWritten | undefined, isWritten: boolean) => void;
  };
/** What belongs to a requirement at a step. What names the requirement itself is linked and let go here. */
export function LinkingDialog(props: LinkingDialogProps) {
  const { project, trace, kind, words, onOpen, fileOf, onDone } = props;
  const { requirement, found } = trace;
  const isLinked = ({ from }: Item): boolean => from.includes(requirement.id);
  const below = new Set(found[kind]);
  const canLink = DIRECT.includes(kind);
  /** Those that are to be the other way round. */
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
  const [sought, setSought] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  // What is linked comes first. It stays in its place when it is ticked
  const all = project.items
    .filter((item) => item.kind === kind && !item.isDropped && (canLink || below.has(item)))
    .toSorted((a, b) => Number(below.has(b)) - Number(below.has(a)));
  const wanted = sought.normalize('NFKC').toLowerCase();
  const seen = all.filter(({ id, title }) =>
    `${id} ${title}`.normalize('NFKC').toLowerCase().includes(wanted),
  );
  const isDouble = ({ id }: Item): boolean => all.filter((one) => one.id === id).length > 1;
  const close = (): void => onDone(undefined, false);
  const save = async (): Promise<void> => {
    setIsBusy(true);
    const links = all
      .filter(({ id }) => turned.has(id))
      .map((item) => ({ item, isLinked: !isLinked(item) }));
    onDone(await tried(() => linkAll(requirement.id, links, fileOf)), true);
  };
  return (
    <Dialog
      open
      title={words.linksOf(requirement.id, words.kinds[kind])}
      description={requirement.title}
      onClose={close}
    >
      {all.length > MANY ? (
        <SearchField
          aria-label={words.seek}
          placeholder={words.seek}
          value={sought}
          onInput={(event: { currentTarget: HTMLInputElement }) =>
            setSought(event.currentTarget.value)
          }
        />
      ) : null}
      {all.length === 0 ? <p className={s['hint']}>{words.nothingYet}</p> : null}
      <ul className={s['choices']}>
        {seen.map((item) => {
          const result = item.row?.at('結果') ?? '';
          const text = `${item.id} ${item.title}${result === '' ? '' : `（${result}）`}`;
          const isThrough = canLink && below.has(item) && !isLinked(item);
          return (
            <li key={`${item.path} ${String(item.line)}`}>
              {canLink ? (
                <Checkbox
                  checked={isLinked(item) !== turned.has(item.id)}
                  disabled={isDouble(item) || fileOf(item.path) === undefined}
                  onChange={() => setTurned(turned.symmetricDifference(new Set([item.id])))}
                >
                  {text}
                  {isThrough ? <span className={s['hint']}> {words.throughOthers}</span> : null}
                </Checkbox>
              ) : (
                <span>{text}</span>
              )}
              <ItemLink item={item} text={words.openFile} onOpen={onOpen} />
            </li>
          );
        })}
      </ul>
      {canLink && all.length > 0 ? <p className={s['hint']}>{words.aboutLinks}</p> : null}
      <DialogActions>
        <Button onClick={close}>{canLink ? words.cancel : words.close}</Button>
        {canLink ? (
          <Button
            emphasis="strong"
            busy={isBusy}
            disabled={turned.size === 0}
            onClick={() => void save()}
          >
            {words.save}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
