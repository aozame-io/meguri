/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { About, Commands, Datum, Thing } from '@meguri-dev/core';
import {
  isDataName,
  patched,
  stepsOf,
  targetOf,
  toPage,
  toToggle,
  withSteps,
} from '@meguri-dev/core/internal';

import { ExternalIcon, PlusIcon, TrashIcon } from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import { Choice, Heading, Muted, TextArea, TextField, ToolButton } from '#najimu-ui';

import { ActionRows } from './actionRows';
import { stepOf } from './actionSteps';
import { valueOf, type FieldEvent, type KeyEvent } from './events';
import { ChooseRow, TextRow } from './fields';
import { Fold } from './fold';
import type { PanelProps } from './formatParts';
import { NumberedChoice } from './severalPart';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type Change = (change: About, group?: string) => void;
type OneProps = { thing: Thing; words: DiagramWords; set: Change };

const ADDRESS = 'address';
const ACTS = 'acts';

function LinkRows({
  editor,
  commands,
  thing,
  words,
  set,
}: OneProps & PanelProps & { commands: Commands }) {
  const { pages } = editor.diagram();
  const link = thing.link ?? '';
  const target = targetOf(link);
  const page = target !== undefined && 'page' in target ? target.page : undefined;
  const steps = stepsOf(link);
  const isAddress = steps === undefined && (target === undefined || 'address' in target);
  const tags = commands.tags().map(({ name }) => [toToggle(name), words.toggleTag(name)] as const);
  const isActing = steps !== undefined && tags.every(([to]) => to !== link);
  const canOpen = target !== undefined && commands.hasLink(thing.id);
  return (
    <>
      <ChooseRow
        label={words.linkTo}
        value={isAddress ? ADDRESS : isActing ? ACTS : page === undefined ? link : toPage(page)}
        options={[
          [ADDRESS, words.linkAddress],
          ...pages.map(({ id, name }) => [toPage(id), name] as const),
          ...tags,
          [ACTS, words.linkActs],
        ]}
        onChange={(to) => {
          // One that the list has goes on with another step
          if (to === ACTS)
            set({ link: withSteps(link, [...(steps ?? []), stepOf('highlight', steps?.at(-1))]) });
          else set({ link: to === ADDRESS ? undefined : to });
        }}
      />
      {isActing ? (
        <ActionRows
          editor={editor}
          commands={commands}
          words={words}
          link={link}
          set={(next, group) => set({ link: next }, group)}
        />
      ) : null}
      {isAddress || canOpen ? (
        <div className={s['layer']}>
          {isAddress ? (
            <TextRow
              mayBeEmpty
              label={words.link}
              value={link}
              onChange={(next) => set({ link: next === '' ? undefined : next }, 'link')}
            />
          ) : null}
          {canOpen ? (
            <ToolButton
              icon={<ExternalIcon />}
              label={words.openLink}
              onClick={() => {
                commands.follow(thing.id);
              }}
            />
          ) : null}
        </div>
      ) : null}
      {link !== '' && steps === undefined && target === undefined ? (
        <Muted>{words.linkRefused}</Muted>
      ) : null}
    </>
  );
}

type WordsRowProps = { label: string; value: string; onWrite: (text: string) => void };
function WordsRow({ label, value, onWrite }: WordsRowProps) {
  const ref = useRef<HTMLLabelElement>(null);
  useEffect(() => {
    const field = ref.current?.querySelector('textarea') ?? null;
    if (field !== null && field.value !== value) field.value = value;
  }, [value]);
  return (
    <label ref={ref} className={s['row']}>
      <span className={s['name']}>{label}</span>
      <TextArea
        className={s['words']}
        rows={2}
        defaultValue={value}
        onInput={(event: FieldEvent) => onWrite(valueOf(event))}
      />
    </label>
  );
}

function DataRows({ thing, words, set }: OneProps) {
  const data = thing.data ?? [];
  const [isRefused, setIsRefused] = useState(false);
  const [added, setAdded] = useState<string | undefined>(undefined);
  const nameRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // On to the value of what was just named
    if (added !== undefined)
      listRef.current?.querySelector<HTMLElement>('li:last-child input')?.focus();
  }, [added]);
  const put = (next: readonly Datum[], group?: string): void => {
    set({ data: next.length === 0 ? undefined : next }, group);
  };
  const add = (): void => {
    const field = nameRef.current?.querySelector('input') ?? null;
    const name = field?.value.trim() ?? '';
    const isNew = isDataName(name) && data.every((one) => one.name !== name);
    setIsRefused(!isNew);
    if (field === null || !isNew) return;
    field.value = '';
    put([...data, { name, value: '' }]);
    setAdded(name);
  };
  return (
    <>
      <Heading level={4} className={s['title']}>
        {words.data}
      </Heading>
      {data.length === 0 ? null : (
        <ul ref={listRef} className={s['layers']}>
          {data.map(({ name, value }) => (
            <li key={name} className={s['layer']}>
              <TextRow
                mayBeEmpty
                label={name}
                value={value}
                onChange={(next) => {
                  const changed = data.map((one) =>
                    one.name === name ? { name, value: next } : one,
                  );
                  put(changed, `data ${name}`);
                }}
              />
              <ToolButton
                icon={<TrashIcon />}
                label={words.removeData(name)}
                onClick={() => put(data.filter((one) => one.name !== name))}
              />
            </li>
          ))}
        </ul>
      )}
      <div ref={nameRef} className={s['layer']}>
        <TextField
          aria-label={words.dataName}
          placeholder={words.dataName}
          invalid={isRefused}
          onInput={() => setIsRefused(false)}
          onKeyDown={(event: KeyEvent) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            add();
          }}
        />
        <ToolButton icon={<PlusIcon />} label={words.addData} onClick={add} />
      </div>
      <div role="status">{isRefused ? <Muted>{words.dataRefused}</Muted> : null}</div>
    </>
  );
}

/** A name alone does not open the part: every screen has one, and it is seen above the screen. */
const isTold = ({ link, tooltip, data = [], placeholders, number, ...more }: Thing): boolean =>
  number !== undefined ||
  ('note' in more && more.note !== undefined) ||
  [link, tooltip].some((one = '') => one !== '') ||
  data.length > 0 ||
  placeholders === true;

/** Where a click on the chosen thing leads, and what is known about it. */
export function AboutPart(props: PanelProps & { commands: Commands; thing: Thing }) {
  const { editor, commands, words, thing } = props;
  const set = (change: About & Pick<Thing, 'number'>, group?: string): void => {
    editor.edit(
      (page) => patched(page, [thing.id], (one) => ({ ...one, ...change })),
      group === undefined ? {} : { group: `${thing.id} ${group}` },
    );
  };
  return (
    <section className={s['part']} aria-label={words.about}>
      <Fold editor={editor} title={words.about} isSet={isTold(thing)}>
        {thing.kind === 'shape' && thing.component !== undefined ? null : (
          <TextRow
            key={`${thing.id} name`}
            mayBeEmpty
            label={words.name}
            value={thing.name ?? ''}
            onChange={(name) => set({ name: name === '' ? undefined : name }, 'name')}
          />
        )}
        <LinkRows {...props} set={set} />
        <WordsRow
          label={words.tooltip}
          value={thing.tooltip ?? ''}
          onWrite={(text) => set({ tooltip: text === '' ? undefined : text }, 'tooltip')}
        />
        {thing.kind === 'shape' ? (
          <WordsRow
            label={words.note}
            value={thing.note?.text ?? ''}
            onWrite={(text) => commands.writeNote({ text })}
          />
        ) : null}
        <DataRows key={thing.id} thing={thing} words={words} set={set} />
        <Choice
          type="checkbox"
          checked={thing.placeholders === true}
          onChange={(placeholders: boolean) => set({ placeholders })}
        >
          {words.placeholders}
        </Choice>
        <NumberedChoice commands={commands} words={words} />
        {thing.number === undefined ? null : (
          <TextRow
            key={`${thing.id} number`}
            mayBeEmpty
            label={words.ownNumber}
            value={thing.number}
            onChange={(number) => set({ number }, 'number')}
          />
        )}
      </Fold>
    </section>
  );
}
