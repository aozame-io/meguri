/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { databaseIn, DIALECTS, sqlOf } from '@meguri-dev/core/internal';

import { CopyIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, FormField, Muted, Select, TextArea } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import { saveText } from './save';
import type { DiagramWords } from './words';

import d from './diagram.module.css';
import s from './panel.module.css';

/** The page when the window was opened. */
export type Databased = {
  readonly things: Parameters<typeof databaseIn>[0]['things'];
  readonly problems: number;
  readonly name: string;
};
type Dialect = (typeof DIALECTS)[number];
type DatabaseProps = { id: string; of: Databased; words: DiagramWords };
function DatabaseText({ id, of, words }: DatabaseProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<Dialect>('postgres');
  const [copied, setCopied] = useState('');
  const text = sqlOf(databaseIn(of), kind);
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
    void saveText(text, `${of.name}.sql`, 'application/sql');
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
                const next = DIALECTS.find((one) => one === valueOf(event));
                if (next !== undefined) setKind(next);
              }}
            >
              <option value="postgres">SQL (PostgreSQL)</option>
              <option value="mysql">SQL (MySQL)</option>
              <option value="sqlite">SQL (SQLite)</option>
            </Select>
          )}
        </FormField>
        <FormField label={words.databaseText} hint={words.databaseHint}>
          {(control) => (
            <TextArea
              key={kind}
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
/** The window with the tables of the page as SQL. */
export function DatabaseWindow({ id, of, words }: DatabaseWindowProps) {
  return (
    <Dialog id={id} title={words.asDatabase} wide>
      {of === undefined ? null : <DatabaseText id={id} of={of} words={words} />}
    </Dialog>
  );
}
