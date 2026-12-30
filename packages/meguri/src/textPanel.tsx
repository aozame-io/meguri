/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { DiagramError, formatOf, type Commands, type Shape, type Stage } from '@meguri-dev/core';
import {
  databaseIn,
  type DesignName,
  designsOn,
  isOnlyShown,
  isScribed,
  showsOnlyTables,
  tellsDrizzle,
  tellsTables,
} from '@meguri-dev/core/internal';

import { CopyIcon } from '#icons';
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from '#jsx';
import { Button, FormField, Muted, TextArea } from '#najimu-ui';

import { FromText } from './fromText';
import { hasText } from './hasText';
import { absentIn } from './leftOut';
import type { DiagramWords } from './words';

import d from './diagram.module.css';
import s from './textPanel.module.css';

type BesideProps = {
  commands: Commands;
  group: Shape;
  words: DiagramWords;
  narrow: boolean;
  /** Whether only the text is saved. */
  inMarkdown: boolean;
};
/** How long the typing rests before the drawing follows. */
const REST = 400;

/** The text of one group. The drawing follows what is typed, and the text what is drawn. */
function Beside({ commands, group, words, narrow, inMarkdown }: BesideProps) {
  const bothWays = inMarkdown ? words.bothWaysInMarkdown : words.bothWays;
  const ref = useRef<HTMLDivElement>(null);
  const text = group.told?.text ?? '';
  const [wrong, setWrong] = useState('');
  const [unfinished, setUnfinished] = useState('');
  const [copied, setCopied] = useState('');
  const nowRef = useRef({ words, text });
  const field = (): HTMLTextAreaElement | null => ref.current?.querySelector('textarea') ?? null;
  useEffect(() => {
    nowRef.current.words = words;
  }, [words]);
  useEffect(() => {
    const before = nowRef.current.text;
    nowRef.current.text = text;
    const area = field();
    // While somebody types there, the field is right and the drawing follows it
    if (area === null || area === area.ownerDocument.activeElement || before === text) return;
    area.value = text;
    setWrong('');
    setUnfinished('');
  }, [text]);

  // Before the field is seen: on a slow machine somebody would type before anything listens
  useLayoutEffect(() => {
    const area = field();
    if (area === null) return undefined;
    area.spellcheck = false;
    // The button that opened the panel is gone with the other panel, and the focus with it
    if (area.ownerDocument.activeElement === area.ownerDocument.body) area.focus();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isComposed = false;
    let isRead = true;
    const write = (): void => {
      clearTimeout(timer);
      timer = undefined;
      try {
        commands.write(group.id, area.value);
      } catch (error) {
        if (!(error instanceof DiagramError)) throw error;
        const now = nowRef.current;
        const { unreadLine, unfinishedLine, unknownText } = now.words;
        isRead = false;
        // Nothing is wrong with SQL or a schema that is only not written to its end
        const isTyped =
          error.line !== undefined && (tellsTables(now.text) || tellsDrizzle(now.text));
        setUnfinished(isTyped ? unfinishedLine(error.line) : '');
        if (isTyped) setWrong('');
        else setWrong(error.line === undefined ? unknownText : unreadLine(error.line));
        return;
      }
      isRead = true;
      setWrong('');
      setUnfinished('');
    };
    const later = (): void => {
      clearTimeout(timer);
      // Half a word of Japanese or Chinese is none of the text yet
      timer = isComposed ? undefined : setTimeout(write, REST);
    };
    const leave = (): void => {
      if (timer !== undefined) write();
      commands.endWriting();
      // What cannot be read stays to be mended
      if (isRead) area.value = commands.toldHere()?.told?.text ?? area.value;
    };
    const { signal, abort } = aborting();
    area.addEventListener(
      'compositionstart',
      () => {
        isComposed = true;
      },
      { signal },
    );
    area.addEventListener(
      'compositionend',
      () => {
        isComposed = false;
        later();
      },
      { signal },
    );
    area.addEventListener('input', later, { signal });
    area.addEventListener('blur', leave, { signal });
    return () => {
      if (timer !== undefined) write();
      commands.endWriting();
      abort();
    };
  }, [commands, group.id]);

  const absent = useMemo(() => absentIn(text).join(', '), [text]);
  const copy = async (): Promise<void> => {
    const now = field()?.value ?? text;
    try {
      await navigator.clipboard.writeText(now);
      setCopied(now);
    } catch {
      // Not allowed here: it is chosen, so that the keys can copy it
      field()?.select();
    }
  };
  return (
    <div ref={ref} className={s['beside']}>
      <FormField
        label={words.fromTextField}
        hint={isScribed(text) && !isOnlyShown(text) ? bothWays : words.oneWay}
        error={wrong}
      >
        {(control) => (
          <TextArea
            {...control}
            className={d['from-text']}
            code // On a phone, what is said below it stays in sight
            rows={narrow ? 7 : 14}
            defaultValue={text}
          />
        )}
      </FormField>
      {absent === '' ? null : (
        <p role="status">
          <Muted>{words.noTables(absent)}</Muted>
        </p>
      )}
      <div className={s['row']}>
        <Button
          size="s"
          onClick={() => {
            void copy();
          }}
        >
          <CopyIcon />
          {words.copyText}
        </Button>
        <span role="status">
          {unfinished === '' && copied !== text ? null : (
            <Muted>{unfinished === '' ? words.copied : unfinished}</Muted>
          )}
        </span>
      </div>
    </div>
  );
}
const aborting = (): { signal: AbortSignal; abort: () => void } => {
  const controller = new AbortController();
  return { signal: controller.signal, abort: () => controller.abort() };
};

/** The way to a text for a page that was drawn by hand. */
function NoText({ stage, words, textId }: TextPanelProps & { textId: string }) {
  const [wrong, setWrong] = useState('');
  const { editor, commands } = stage;
  const page = editor.page();
  const { things } = page;
  const hasTables = useMemo(() => databaseIn({ things }).tables.length > 0, [things]);
  const isAllTables = useMemo(() => hasTables && showsOnlyTables(page), [hasTables, page]);
  if (hasText(stage)) return <Muted>{words.chooseTold}</Muted>;
  const make = (telling: 'mermaid' | 'er' | 'sql' | DesignName) => (): void => {
    try {
      commands.makeTold(telling);
    } catch (error) {
      if (!(error instanceof DiagramError)) throw error;
      setWrong(telling === 'mermaid' ? words.notInMermaid : words.notInSql);
    }
  };
  // The screens of a flow are told by their own file
  if (editor.diagram().format === 'flow') return <Muted>{words.notInMermaid}</Muted>;
  if (things.every(({ kind }) => kind === 'layer'))
    return (
      <>
        <Muted>{words.startText}</Muted>
        <Button opens={textId}>{words.fromText}</Button>
      </>
    );
  return (
    <>
      {designsOn(page).map((name) => (
        <Fragment key={name}>
          <Muted>{words.designs[name].makeTextHint}</Muted>
          <Button onClick={make(name)}>{words.designs[name].makeText}</Button>
        </Fragment>
      ))}
      {hasTables ? (
        <>
          <Muted>{words.makeSqlHint}</Muted>
          <Button onClick={make('sql')}>{words.makeSql}</Button>
          <Button onClick={make('er')}>{words.makeEr}</Button>
        </>
      ) : null}
      {isAllTables ? null : (
        <>
          <Muted>{words.makeTextHint}</Muted>
          <Button onClick={make('mermaid')}>{words.makeText}</Button>
        </>
      )}
      <span role="alert">{wrong}</span>
    </>
  );
}

export type TextPanelProps = {
  stage: Stage;
  words: DiagramWords;
  narrow: boolean;
};
/** The text that a diagram was made of, beside the drawing. Both can be changed. */
export function TextPanel(props: TextPanelProps) {
  const { stage, words, narrow } = props;
  const group = stage.commands.toldHere();
  const textId = useId();
  return (
    <div className={s['panel']}>
      {group === undefined ? (
        <NoText {...props} textId={textId} />
      ) : (
        <Beside
          key={group.id}
          commands={stage.commands}
          group={group}
          words={words}
          narrow={narrow}
          inMarkdown={formatOf(stage.editor.diagram()) === 'md'}
        />
      )}
      {/* It stays when its text is in: then it says what found no place in the drawing */}
      <FromText id={textId} stage={stage} words={words} />
    </div>
  );
}
