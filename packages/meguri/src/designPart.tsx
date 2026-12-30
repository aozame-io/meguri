/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor, ThingId } from '@meguri-dev/core';
import type { DesignName } from '@meguri-dev/core/internal';
import { designs } from '@meguri-dev/core/later';

import { PlusIcon } from '#icons';
import { Button, Heading, Muted, RowButton } from '#najimu-ui';

import { TextRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type DesignProps = {
  name: DesignName;
  editor: Editor;
  commands: Commands;
  words: DiagramWords;
};
type RowsProps = {
  title: string;
  rows: readonly { readonly key: string; readonly id: ThingId; readonly text: string }[];
};

/** What the page has of a design for a database: how each thing is read, and what is not yet right. */
export function View({ name, editor, commands, words: all }: DesignProps) {
  const page = editor.page();
  const words = all.designs[name];
  const speech = designs.SPEECHES[name];
  const cards = designs.cardsIn(page, speech);
  const ways = speech.ways(cards);
  const troubles = speech.problems(cards).map(({ kind, id, names }) => ({
    key: `${kind} ${id} ${names.join(' ')}`,
    id,
    text: words.problem[kind]?.(names[0] ?? '', names[1] ?? '') ?? names.join(', '),
  }));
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
    const reads = ways.map(({ id, name: read, label, place }) => ({
      key: id,
      id,
      // What it reads is not there yet, which the problems tell
      text:
        label === ''
          ? read
          : `${read}: ${[label, place].filter((part) => part !== '').join(' → ')}`,
    }));
    return (
      <>
        {listed({ title: words.reads, rows: reads })}
        {listed({ title: words.problems, rows: troubles })}
        {isFixed ? null : (
          <section className={s['part']}>
            <Button
              size="s"
              onClick={() => {
                designs.addDesignCard(
                  editor,
                  speech,
                  speech.newKind,
                  words.newCard,
                  speech.freshRows(cards),
                );
                commands.show();
              }}
            >
              <PlusIcon />
              {words.addCard}
            </Button>
          </section>
        )}
      </>
    );
  }
  const id = second === undefined ? designs.cardOf(page, chosen, speech) : undefined;
  const card = cards.find((one) => one.id === id);
  if (card === undefined) return null;
  const { kind } = card;
  const row = card.rows.find((one) => one.id === chosen);
  const way = ways.find((one) => one.id === chosen);
  return (
    <section className={s['part']} aria-label={words.title}>
      <Heading level={3} className={s['title']}>
        {words.title}
      </Heading>
      {way === undefined || way.label === '' ? null : (
        <Muted>
          {words.from}: {way.label} → {way.place}
        </Muted>
      )}
      {way === undefined || way.keys === '' ? null : (
        <Muted>
          {words.keys}: {way.keys}
        </Muted>
      )}
      {troubles
        .filter((one) => one.id === chosen)
        .map(({ key, text }) => (
          <Muted key={key}>{text}</Muted>
        ))}
      {row === undefined || isFixed ? null : (
        <TextRow
          key={row.id}
          label={words.rowText}
          value={row.text}
          isLong
          onChange={(to) => designs.writeDesignRow(editor, row.id, to)}
        />
      )}
      <Muted>{words.hint[kind]}</Muted>
      {isFixed ? null : (
        <Button
          size="s"
          onClick={() => {
            const text = words.newRow[kind] ?? '';
            const next = kind === 'reads' ? `${text}: ${speech.firstAsk(cards)}` : text;
            designs.addDesignRow(editor, card.id, next);
            commands.show();
          }}
        >
          <PlusIcon />
          {words.addRow[kind]}
        </Button>
      )}
    </section>
  );
}
