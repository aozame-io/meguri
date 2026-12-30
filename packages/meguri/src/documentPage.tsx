/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Diagram, Stage } from '@meguri-dev/core';
import { isComposing } from '@meguri-dev/core/internal';

import { PencilIcon, PlusIcon } from '#icons';
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from '#jsx';
import { Button, ToolButton } from '#najimu-ui';

import { pictured, picturesOf } from './documentPictures';
import { DocumentTools } from './documentTools';
import { askIn, isMark } from './drawnMarks';
import { onFieldKey } from './fieldKeys';
import { keyed } from './keyed';
import { MarkdownView } from './markdownView';
import { useWriting, type Writing } from './useWriting';
import type { DiagramWords } from './words';
import { levelOf, placeIn, shortened, ticked } from './writing';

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

/** As high as its text, and with letters as large as those that are read then. */
function fit(area: HTMLTextAreaElement): void {
  area.dataset['level'] = levelOf(area.value);
  area.style.height = 'auto';
  area.style.height = `${String(area.scrollHeight)}px`;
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

/** Writes in a block. What only asks for words stays as it is, and they come below it. */
function beginAt({ all, begin, add }: Writing, at: number, start?: number): void {
  if (askIn(all?.[at]?.text ?? '') === undefined) begin(at, start);
  else add(at);
}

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
        const box = target.closest('[data-check]');
        if (block !== null && box !== null) {
          const boxes = [...block.querySelectorAll('[data-check]')];
          now().writing.change(at, ticked(text, boxes.indexOf(box)));
          return;
        }
        const read = block === null ? undefined : readBefore(block, event);
        beginAt(now().writing, at, read === undefined ? undefined : placeIn(text, read));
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
  const isBlank = all?.length === 0;
  const { add } = writing;
  const isBegunRef = useRef(false);
  useEffect(() => {
    // There is nothing to read yet: the first letter needs no press before it
    if (!isBlank || readOnly || isBegunRef.current) return;
    isBegunRef.current = true;
    add(-1);
  }, [isBlank, readOnly, add]);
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
            const next = all?.[i + 1];
            const isAnswered =
              next !== undefined && !isMark(next.text) && next.token?.type !== 'heading';
            if (i !== at && (isMark(block.text) || (isAnswered && askIn(block.text) !== undefined)))
              return null;
            const tokens = tokensOf(block);
            const said = pictured(tokens);
            const picture = pictures.get(said);
            const unread = diagram.markdown?.unread?.find(({ text }) => text === said);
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
                <MarkdownView tokens={tokens} pictures={pictures} />
                {unread === undefined ? null : (
                  <p className={s['unread']}>{words.documentUnread(unread.line)}</p>
                )}
                {readOnly ? null : (
                  <span className={s['hand']}>
                    <ToolButton
                      icon={<PencilIcon />}
                      label={words.documentEdit(shortened(block.text))}
                      onClick={() => beginAt(writing, i)}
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
