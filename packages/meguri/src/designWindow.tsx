/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import type { DesignName } from '@meguri-dev/core/internal';
import { designs } from '@meguri-dev/core/later';

import { CopyIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, FormField, Muted, Select, TextArea } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import { saveText } from './save';
import { windowTitle } from './windowTitle';
import type { DiagramWords } from './words';

import d from './diagram.module.css';
import s from './panel.module.css';

export type DesignWindowProps = {
  name: DesignName;
  stage: Stage;
  words: DiagramWords;
  onClose: () => void;
};
/** The window with the design for a database as others take it. */
export function View({ name, stage, words, onClose }: DesignWindowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [copied, setCopied] = useState('');
  const page = stage.editor.page();
  const said = words.designs[name];
  const speech = designs.SPEECHES[name];
  const cards = designs.cardsIn(page, speech);
  const problems = speech.problems(cards);
  const notesOf = (id: string): string =>
    problems
      .filter((one) => one.id === id)
      .map(({ kind, names }) => said.problem[kind]?.(names[0] ?? '', names[1] ?? '') ?? '')
      .join(' ');
  const files = [
    ...speech.files(cards),
    {
      title: said.sheet,
      end: 'md',
      type: 'text/markdown',
      text: speech.sheet(cards, said.titles, notesOf),
    },
  ];
  const file = files[at] ?? files[0];
  const text = file?.text ?? '';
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
    if (file !== undefined) void saveText(text, `${page.name}.${file.end}`, file.type);
  };
  return (
    <Dialog open title={windowTitle(said.exportIt)} wide onClose={onClose}>
      <div ref={ref} className={s['steps']}>
        <FormField label={words.databaseAs}>
          {(control) => (
            <Select
              {...control}
              value={String(at)}
              onChange={(event: FieldEvent) => setAt(Number(valueOf(event)))}
            >
              {files.map(({ title }, i) => (
                <option key={title} value={String(i)}>
                  {title}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label={words.databaseText} hint={said.fileHint}>
          {(control) => (
            <TextArea
              key={at}
              {...control}
              className={d['from-text']}
              code
              readOnly
              rows={16}
              defaultValue={text}
            />
          )}
        </FormField>
        {problems.length === 0 ? null : <Muted>{said.count(problems.length)}</Muted>}
        <span role="status">{copied === text ? <Muted>{words.copied}</Muted> : null}</span>
      </div>
      <DialogActions>
        <Button onClick={onClose}>{words.cancel}</Button>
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
    </Dialog>
  );
}
