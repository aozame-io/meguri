/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { databaseIn, DIALECTS, sheetOf, sqlOf, type Dialect } from '@meguri-dev/core/internal';

import { CopyIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, FormField, Muted, Select, TextArea } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import { saveText } from './save';
import { useLater } from './useLater';
import type { DiagramWords } from './words';

import d from './diagram.module.css';
import s from './panel.module.css';

/** The page when the window was opened. */
export type Databased = {
  readonly things: Parameters<typeof databaseIn>[0]['things'];
  readonly problems: number;
  readonly name: string;
};
const KINDS = [...DIALECTS, 'sheet'] as const;
type Kind = (typeof KINDS)[number] | `drizzle ${Dialect}`;
const ALL: readonly Kind[] = [...KINDS, ...DIALECTS.map((one) => `drizzle ${one}` as const)];
const loadDrizzle = () => import('./drizzled');
/** The end of the name of a file, and its type. */
const fileOf = (kind: Kind): readonly [string, string] => {
  if (kind === 'sheet') return ['md', 'text/markdown'];
  return kind.startsWith('drizzle') ? ['ts', 'text/typescript'] : ['sql', 'application/sql'];
};
type DatabaseProps = { id: string; of: Databased; words: DiagramWords };
function DatabaseText({ id, of, words }: DatabaseProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<Kind>('postgres');
  const [copied, setCopied] = useState('');
  const database = databaseIn(of);
  const drizzle = useLater(loadDrizzle);
  const drizzled = DIALECTS.find((one) => kind === `drizzle ${one}`);
  const text =
    kind === 'sheet'
      ? sheetOf(database, words.sheetTitles)
      : drizzled === undefined
        ? sqlOf(database, DIALECTS.find((one) => one === kind) ?? 'postgres')
        : (drizzle?.drizzleOf(database, drizzled) ?? '');
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      // Not allowed here: it is chosen, so that the keys can copy it
      ref.current?.querySelector('textarea')?.select();
    }
  };
  const save = (): void => {
    const [end, type] = fileOf(kind);
    void saveText(text, `${of.name}.${end}`, type);
  };
  return (
    <>
      <div ref={ref} className={s['steps']}>
        <FormField label={words.databaseAs}>
          {(control) => (
            <Select
              {...control}
              value={kind}
              onChange={(event: FieldEvent) => {
                const next = ALL.find((one) => one === valueOf(event));
                if (next !== undefined) setKind(next);
              }}
            >
              <option value="postgres">SQL (PostgreSQL)</option>
              <option value="mysql">SQL (MySQL)</option>
              <option value="sqlite">SQL (SQLite)</option>
              <option value="drizzle postgres">Drizzle (PostgreSQL)</option>
              <option value="drizzle mysql">Drizzle (MySQL)</option>
              <option value="drizzle sqlite">Drizzle (SQLite)</option>
              <option value="sheet">{words.databaseSheet}</option>
            </Select>
          )}
        </FormField>
        <FormField label={words.databaseText} hint={words.databaseHint}>
          {(control) => (
            <TextArea
              key={`${kind} ${String(text === '')}`}
              {...control}
              className={d['from-text']}
              code
              readOnly
              rows={16}
              defaultValue={text}
            />
          )}
        </FormField>
        {of.problems === 0 ? null : <Muted>{words.databaseCount(of.problems)}</Muted>}
        <span role="status">{copied === text ? <Muted>{words.copied}</Muted> : null}</span>
      </div>
      <DialogActions>
        <Button closes={id}>{words.cancel}</Button>
        <Button
          onClick={() => {
            void copy();
          }}
        >
          <CopyIcon />
          {words.copyText}
        </Button>
        <Button emphasis="strong" onClick={save}>
          {words.downloadIt}
        </Button>
      </DialogActions>
    </>
  );
}

type DatabaseWindowProps = Omit<DatabaseProps, 'of'> & { of: Databased | undefined };
/** The window with the tables of the page as SQL or as a schema of Drizzle, or as a document that describes them. */
export function DatabaseWindow({ id, of, words }: DatabaseWindowProps) {
  return (
    <Dialog id={id} title={words.asDatabase} wide>
      {of === undefined ? null : <DatabaseText id={id} of={of} words={words} />}
    </Dialog>
  );
}
