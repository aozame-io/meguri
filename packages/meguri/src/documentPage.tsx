/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Diagram, Stage } from '@meguri-dev/core';
import { isComposing } from '@meguri-dev/core/internal';

import { PencilIcon, PlusIcon } from '#icons';
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from '#jsx';
import { Button, ToolButton } from '#najimu-ui';

import { picturesOf } from './documentPictures';
import { DocumentTools } from './documentTools';
import { keyed } from './keyed';
import { MarkdownView } from './markdownView';
import { useWriting, type Writing } from './useWriting';
import type { DiagramWords } from './words';
import { entered, indented, levelOf, linked, marked, placeIn, type Field } from './writing';

import d from './diagram.module.css';
import s from './document.module.css';

export type DocumentPageProps = {
  stage: Stage;
  diagram: Diagram;
  words: DiagramWords;
  readOnly: boolean;
  /** What is always in the bar: the File menu, and the way to the drawing. */
  children: ReactNode;
  onSave: (() => void) | undefined;
  /** Shows the page with that diagram, to draw on it. */
  onDrawing: (page: string) => void;
};

const fieldOf = (area: HTMLTextAreaElement): Field => ({
  text: area.value,
  start: area.selectionStart,
  end: area.selectionEnd,
});
/** As high as its text, and with letters as large as those that are read then. */
function fit(area: HTMLTextAreaElement): void {
  area.dataset['level'] = levelOf(area.value);
  area.style.height = 'auto';
  area.style.height = `${String(area.scrollHeight)}px`;
}
const isFirstLine = ({ text, start }: Field): boolean => !text.slice(0, start).includes('\n');
const isLastLine = ({ text, end }: Field): boolean => !text.slice(end).includes('\n');

/** The keys in the field that do more than a letter. `true` when it did something. */
function onFieldKey(event: KeyboardEvent, writing: Writing): boolean {
  const { fieldRef, at, all = [] } = writing;
  const area = fieldRef.current;
  if (area === null || at === undefined) return false;
  const field = fieldOf(area);
  const isBare = field.start === field.end && !event.shiftKey && !event.altKey;
  const held = event.ctrlKey || event.metaKey;
  if (held) {
    const key = event.key.toLowerCase();
    if (event.shiftKey || event.altKey) return false;
    if (key === 'enter') writing.end();
    else if (key === 'b') writing.put(marked(field, '**'));
    else if (key === 'i') writing.put(marked(field, '*'));
    else if (key === 'e') writing.put(marked(field, '`'));
    else if (key === 'k') writing.put(linked(field));
    else return false;
    return true;
  }
  switch (event.key) {
    case 'Escape': {
      writing.end();
      return true;
    }
    case 'Enter': {
      if (event.shiftKey || event.altKey) return false;
      const next = entered(field);
      if (next === undefined) return false;
      if ('parts' in next) writing.part(next.parts);
      else writing.put(next.field);
      return true;
    }
    case 'Tab': {
      const next = indented(field, event.shiftKey ? -1 : 1);
      if (next !== undefined) writing.put(next);
      return next !== undefined;
    }
    case 'Backspace': {
      if (!isBare || field.start > 0 || at === 0) return false;
      writing.merge();
      return true;
    }
    case 'ArrowUp': {
      if (!isBare || !isFirstLine(field) || at === 0) return false;
      writing.begin(at - 1);
      return true;
    }
    case 'ArrowDown': {
      if (!isBare || !isLastLine(field) || at === all.length - 1) return false;
      writing.begin(at + 1, 0);
      return true;
    }
    default: {
      return false;
    }
  }
}

/** What was read before the place that was pressed. */
function readBefore(block: Element, { clientX, clientY }: MouseEvent): string | undefined {
  // Not in every browser yet
  if (!('caretPositionFromPoint' in document)) return undefined;
  const place = document.caretPositionFromPoint(clientX, clientY);
  if (place === null || !block.contains(place.offsetNode)) return undefined;
  const range = document.createRange();
  range.setStart(block, 0);
  range.setEnd(place.offsetNode, place.offset);
  return range.toString();
}
/** The block that something is in, by its place in the document. */
const placeOf = (target: EventTarget | null): number | undefined => {
  const block = target instanceof Element ? target.closest<HTMLElement>('[data-block]') : null;
  return block === null ? undefined : Number(block.dataset['block']);
};

/** Listens for what is done on the page. The frameworks type and time these events each in its own way. */
function useHands(props: DocumentPageProps, writing: Writing) {
  const ref = useRef<HTMLDivElement>(null);
  const nowRef = useRef({ props, writing });
  // Not a frame later: the next key is for what is on the page now
  useLayoutEffect(() => {
    nowRef.current = { props, writing };
  });
  useEffect(() => {
    const whole = ref.current;
    if (whole === null) return undefined;
    const gone = new AbortController();
    const { signal } = gone;
    const now = () => nowRef.current;
    whole.addEventListener(
      'click',
      (event) => {
        const { target } = event;
        const at = placeOf(target);
        if (at === undefined || now().props.readOnly || !(target instanceof Element)) return;
        // Links and buttons do what they say, and a text can be chosen to be copied
        if (target.closest('a, button, textarea') !== null) return;
        if (getSelection()?.isCollapsed === false) return;
        const { text = '' } = now().writing.all?.[at] ?? {};
        const block = target.closest('[data-block]');
        const read = block === null ? undefined : readBefore(block, event);
        now().writing.begin(at, read === undefined ? undefined : placeIn(text, read));
      },
      { signal },
    );
    whole.addEventListener(
      'input',
      ({ target }) => {
        const { writing: own } = now();
        if (target !== own.fieldRef.current || own.fieldRef.current === null) return;
        fit(own.fieldRef.current);
        own.writeSoon();
      },
      { signal },
    );
    whole.addEventListener(
      'keydown',
      (event) => {
        const { props: given, writing: own } = now();
        const { target } = event;
        // Enter also takes the word that is being converted
        if (isComposing(event)) return;
        const isField = target !== null && target === own.fieldRef.current;
        const at = placeOf(target) ?? own.at;
        const key = event.key.toLowerCase();
        const { editor } = given.stage;
        const held = (event.ctrlKey || event.metaKey) && !event.altKey;
        if (held && key === 's' && !event.shiftKey) {
          own.write();
          if (given.onSave === undefined) return;
          given.onSave();
        } else if (held && !isField && !given.readOnly && (key === 'z' || key === 'y')) {
          if (key === 'y' || event.shiftKey) editor.redo();
          else editor.undo();
        } else if (!isField || !onFieldKey(event, own)) return;
        event.preventDefault();
        event.stopPropagation();
        // The next key is for the block, though its field is gone
        if (isField && own.fieldRef.current === null) return;
        if (event.key === 'Escape')
          setTimeout(() =>
            whole.querySelector<HTMLElement>(`[data-block="${String(at)}"] button`)?.focus(),
          );
      },
      { signal },
    );
    whole.addEventListener(
      'mousedown',
      (event) => {
        const { target } = event;
        // The field keeps what is chosen in it while a button is pressed
        if (target instanceof Element && target.closest('[data-tools]') !== null)
          event.preventDefault();
      },
      { signal },
    );
    whole.addEventListener(
      'focusout',
      () => {
        now().writing.write();
        setTimeout(() => {
          const { fieldRef, end } = now().writing;
          const has = document.activeElement;
          // Another window has the keys for a while
          if (fieldRef.current === null || has === fieldRef.current) return;
          if (has?.closest('[data-tools]') && whole.contains(has)) return;
          end();
        });
      },
      { signal },
    );
    return () => gone.abort();
  }, []);
  return ref;
}

/** A file of Markdown as it is read, in place of the drawing. A block that is pressed is written in where it stands. */
export function DocumentPage(props: DocumentPageProps) {
  const { stage, diagram, words, readOnly } = props;
  const writing = useWriting(stage, diagram);
  const { all, at, read, fieldRef, turn } = writing;
  const ref = useHands(props, writing);
  const pictures = useMemo(() => picturesOf(diagram, stage), [diagram, stage]);
  useLayoutEffect(() => {
    if (fieldRef.current !== null) fit(fieldRef.current);
  }, [turn, fieldRef]);
  const tokensOf = ({ text, token }: NonNullable<typeof all>[number]) =>
    token === undefined ? (read?.(text) ?? []) : [token];
  return (
    <div ref={ref} className={s['screen']}>
      <div className={d['bar']} role="group" aria-label={words.tools}>
        {props.children}
        {readOnly ? null : <DocumentTools stage={stage} words={words} writing={writing} />}
      </div>
      <div className={s['paper']}>
        <article className={s['page']} aria-label={words.documentRead}>
          {keyed(all ?? [], ({ text }) => text).map(([key, block], i) => {
            const picture = pictures.get(pictured(block.text));
            return i === at ? (
              // oxlint-disable-next-line react/forbid-elements -- it looks like the text of the page, not like a field of a form
              <textarea
                key={`field ${String(turn)}`}
                ref={fieldRef}
                className={s['field']}
                aria-label={words.documentBlock}
                placeholder={words.documentPlaceholder}
                rows={1}
              />
            ) : (
              <div key={key} className={s['block']} data-block={i}>
                <MarkdownView tokens={tokensOf(block)} pictures={pictures} />
                {readOnly ? null : (
                  <span className={s['hand']}>
                    <ToolButton
                      icon={<PencilIcon />}
                      label={words.documentEdit(shortened(block.text))}
                      onClick={() => writing.begin(i)}
                    />
                  </span>
                )}
                {picture === undefined ? null : (
                  <Button size="s" onClick={() => props.onDrawing(picture.page)}>
                    {readOnly ? words.documentLook : words.documentDraw}
                  </Button>
                )}
              </div>
            );
          })}
          {readOnly || all === undefined ? null : (
            <Button
              emphasis="quiet"
              className={s['more']}
              onClick={() => writing.add(all.length - 1)}
            >
              <PlusIcon />
              {all.length === 0 ? words.documentStart : words.documentMore}
            </Button>
          )}
        </article>
      </div>
    </div>
  );
}
/** What is in the code block, if it is one of a diagram. */
const pictured = (text: string): string =>
  /^\s*(?:`{3,}|~{3,})\s*mermaid[^\n]*\n(?<inner>[\s\S]*)\n[^\n]*$/iu
    .exec(text)
    ?.groups?.['inner']?.trim() ?? '';
/** Enough of a block to know it by. */
const shortened = (text: string): string => {
  const [line = ''] = text.replace(/^[\s#>*+-]+/u, '').split('\n');
  return line.length > 30 ? `${line.slice(0, 30)}…` : line;
};
