/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor, ThingId } from '@meguri-dev/core';
import { dynamo } from '@meguri-dev/core/later';

import { PlusIcon } from '#icons';
import { Button, Heading, Muted, RowButton } from '#najimu-ui';

import { TextRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type DynamoProps = { editor: Editor; commands: Commands; words: DiagramWords };
type RowsProps = {
  title: string;
  rows: readonly { readonly key: string; readonly id: ThingId; readonly text: string }[];
};

/** What the page has of a design for DynamoDB: how each thing is read, and what is not yet right. */
export function View({ editor, commands, words }: DynamoProps) {
  const page = editor.page();
  const design = dynamo.designIn(page);
  const isFixed = editor.state().fixed;
  const go = (id: ThingId): void => {
    editor.select([id]);
    commands.show();
  };
  const listed = ({ title, rows }: RowsProps) =>
    rows.length === 0 ? null : (
      <section className={s['part']} aria-label={title}>
        <Heading level={3} className={s['title']}>
          {title}
        </Heading>
        <ul className={s['problems']}>
          {rows.map(({ key, id, text }) => (
            <li key={key}>
              <RowButton size="s" title={text} onClick={() => go(id)} />
            </li>
          ))}
        </ul>
      </section>
    );
  const [chosen, second] = editor.selection();
  if (chosen === undefined) {
    const reads = design.reads.map((read) => {
      const answer = dynamo.answerTo(design, read);
      const place = answer.index?.name === '' ? answer.table?.name : answer.index?.name;
      const way = [dynamo.answerLabel(answer), place].filter((part) => part !== undefined);
      // What it reads is not there yet, which the problems tell
      const text = read.strangers.length > 0 ? read.name : `${read.name}: ${way.join(' → ')}`;
      return { key: read.id, id: read.id, text };
    });
    const problems = dynamo.dynamoProblemsIn(design).map(({ kind, id, names }) => ({
      key: `${kind} ${id} ${names.join(' ')}`,
      id,
      text: words.dynamoProblem[kind](names[0] ?? '', names[1] ?? ''),
    }));
    return (
      <>
        {listed({ title: words.dynamoReads, rows: reads })}
        {listed({ title: words.dynamoProblems, rows: problems })}
        {isFixed ? null : (
          <section className={s['part']}>
            <Button
              size="s"
              onClick={() => {
                const [main] = design.tables[0]?.indexes ?? [];
                const keys = [...(main?.partition ?? []), ...(main?.sort ?? [])];
                dynamo.addDynamoCard(
                  editor,
                  'item',
                  words.dynamoItem,
                  keys.map(({ name }) => `${name} = ITEM#{id}`),
                );
                commands.show();
              }}
            >
              <PlusIcon />
              {words.addDynamoItem}
            </Button>
          </section>
        )}
      </>
    );
  }
  const id = second === undefined ? dynamo.cardOf(page, chosen) : undefined;
  const card = dynamo.cardsIn(page).find((one) => one.id === id);
  if (card === undefined) return null;
  const { kind } = card;
  const row = card.rows.find((one) => one.id === chosen);
  const read = design.reads.find((one) => one.id === chosen);
  const answer = read && dynamo.answerTo(design, read);
  const problems = dynamo.dynamoProblemsIn(design).filter((one) => one.id === chosen);
  return (
    <section className={s['part']} aria-label={words.dynamo}>
      <Heading level={3} className={s['title']}>
        {words.dynamo}
      </Heading>
      {answer?.index === undefined ? null : (
        <>
          <Muted>
            {words.dynamoFrom}: {dynamo.answerLabel(answer)} →{' '}
            {answer.index.name || answer.table?.name}
          </Muted>
          <Muted>
            {words.dynamoKeys}: {answer.keys}
          </Muted>
        </>
      )}
      {problems.map(({ kind: what, names }) => (
        <Muted key={`${what} ${names.join(' ')}`}>
          {words.dynamoProblem[what](names[0] ?? '', names[1] ?? '')}
        </Muted>
      ))}
      {row === undefined || isFixed ? null : (
        <TextRow
          key={row.id}
          label={words.dynamoText}
          value={row.text}
          isLong
          onChange={(to) => dynamo.writeDynamoRow(editor, row.id, to)}
        />
      )}
      <Muted>{words.dynamoHint[kind]}</Muted>
      {isFixed ? null : (
        <Button
          size="s"
          onClick={() => {
            const text = words.dynamoRow[kind];
            const next = kind === 'reads' ? `${text}: ${dynamo.firstAsk(design)}` : text;
            dynamo.addDynamoRow(editor, card.id, next);
            commands.show();
          }}
        >
          <PlusIcon />
          {words.addDynamoRow[kind]}
        </Button>
      )}
    </section>
  );
}
