/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import { dynamo } from '@meguri-dev/core/later';

import { CopyIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, FormField, Muted, Select, TextArea } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import { saveText } from './save';
import type { DiagramWords } from './words';

import d from './diagram.module.css';
import s from './panel.module.css';

const FILES = {
  json: ['json', 'application/json'],
  md: ['md', 'text/markdown'],
} as const;
export type DynamoWindowProps = { stage: Stage; words: DiagramWords; onClose: () => void };
/** The window with the design for DynamoDB of the page as others take it. */
export function View({ stage, words, onClose }: DynamoWindowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState('cloudformation');
  const [copied, setCopied] = useState('');
  const page = stage.editor.page();
  const design = dynamo.designIn(page);
  const problems = dynamo.dynamoProblemsIn(design);
  const saidOf = (id: string): string =>
    problems
      .filter((one) => one.id === id)
      .map((one) => words.dynamoProblem[one.kind](one.names[0] ?? '', one.names[1] ?? ''))
      .join(' ');
  const labels = new Map(
    design.reads.map((read) => [read.id, dynamo.answerLabel(dynamo.answerTo(design, read))]),
  );
  // Each `aws` command makes one table
  const kinds = [
    { kind: 'cloudformation', title: 'CloudFormation (JSON)', file: FILES.json },
    ...design.tables.map(({ name }, i) => ({
      kind: `table ${String(i)}`,
      title: `aws dynamodb create-table --cli-input-json (${name})`,
      file: FILES.json,
    })),
    { kind: 'sheet', title: words.dynamoSheet, file: FILES.md },
  ];
  const table = design.tables[Number(/^table (?<at>\d+)$/u.exec(kind)?.groups?.['at'] ?? -1)];
  const text =
    kind === 'sheet'
      ? dynamo.dynamoSheet(design, words.dynamoTitles, (id) => labels.get(id) ?? '', saidOf)
      : table === undefined
        ? dynamo.cloudFormationOf(design)
        : dynamo.createTableOf(design, table);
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
    const [end, type] = kinds.find((one) => one.kind === kind)?.file ?? FILES.json;
    void saveText(text, `${page.name}.${end}`, type);
  };
  return (
    <Dialog open title={words.asDynamo} wide onClose={onClose}>
      <div ref={ref} className={s['steps']}>
        <FormField label={words.databaseAs}>
          {(control) => (
            <Select
              {...control}
              value={kind}
              onChange={(event: FieldEvent) => setKind(valueOf(event))}
            >
              {kinds.map((one) => (
                <option key={one.kind} value={one.kind}>
                  {one.title}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label={words.databaseText} hint={words.dynamoHintOut}>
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
        {problems.length === 0 ? null : <Muted>{words.dynamoCount(problems.length)}</Muted>}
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
