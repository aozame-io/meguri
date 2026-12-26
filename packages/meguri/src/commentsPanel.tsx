/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Comment, Editor, Remark } from '@meguri-dev/core';
import { isComposing, newId } from '@meguri-dev/core/internal';

import { useEffect, useRef, useState, type ReactNode } from '#jsx';
import { Badge, Button, Choice, Muted, RelativeTime, TextArea, Tool } from '#najimu-ui';

import type { KeyEvent } from './events';
import type { Commenting } from './useComments';
import type { DiagramWords } from './words';

import s from './comments.module.css';

type Send = (text: string) => void;
type WriteProps = {
  label: string;
  send: string;
  onSend: Send;
  /** Whether the focus goes into it as it appears. */
  begins?: boolean;
  onCancel?: () => void;
  cancel?: string;
};
/** A field for a text with the button that sends it. */
function Write({ label, send, onSend, begins = false, onCancel, cancel }: WriteProps) {
  const ref = useRef<HTMLDivElement>(null);
  const field = (): HTMLTextAreaElement | null => ref.current?.querySelector('textarea') ?? null;
  useEffect(() => {
    if (begins) field()?.focus();
  }, [begins]);
  const give = (): void => {
    const now = field();
    const text = now?.value.trim() ?? '';
    if (now === null) return;
    if (text === '') {
      now.focus();
      return;
    }
    now.value = '';
    onSend(text);
  };
  return (
    <div ref={ref} className={s['write']}>
      <TextArea
        className={s['field']}
        aria-label={label}
        placeholder={label}
        rows={2}
        onKeyDown={(event: KeyEvent & { ctrlKey: boolean; metaKey: boolean }) => {
          if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || isComposing(event))
            return;
          event.preventDefault();
          give();
        }}
      />
      <div className={s['actions']}>
        <Button size="s" onClick={give}>
          {send}
        </Button>
        {onCancel === undefined ? null : (
          <Button size="s" quiet onClick={onCancel}>
            {cancel}
          </Button>
        )}
      </div>
    </div>
  );
}

function Said({ remark, locale, before }: { remark: Remark; locale: string; before?: ReactNode }) {
  // A file from elsewhere may say anything as the time
  const isTime = !Number.isNaN(Date.parse(remark.at));
  return (
    <>
      <span className={s['who']}>
        {before}
        <span className={s['by']}>{remark.by}</span>
        {isTime ? (
          <span className={s['time']}>
            <RelativeTime date={remark.at} locale={locale} />
          </span>
        ) : null}
      </span>
      <span className={s['text']}>{remark.text}</span>
    </>
  );
}

/** Takes a second press, as it cannot be undone. */
function Delete({ words, onDelete }: { words: DiagramWords; onDelete: () => void }) {
  const [asks, setAsks] = useState(false);
  return (
    <Button
      size="s"
      quiet
      tone={asks ? 'danger' : 'neutral'}
      onClick={() => {
        if (asks) onDelete();
        else setAsks(true);
      }}
      onBlur={() => setAsks(false)}
    >
      {asks ? words.deleteForGood : words.deleteComment}
    </Button>
  );
}

const remarkOf = (by: string, text: string): Remark => ({
  id: newId(),
  by,
  at: new Date().toISOString(),
  text,
});

export type CommentsPanelProps = {
  editor: Editor;
  words: DiagramWords;
  locale: string;
  /** Who writes. Without one, the comments are only read. */
  author: string | undefined;
  commenting: Commenting;
};

/** What people say about the page: one entry for each sign on the drawing, with the replies to it. */
export function CommentsPanel({ editor, words, locale, author, commenting }: CommentsPanelProps) {
  const { shown, open, setOpen, draft, setDraft, begin, settled, setSettled } = commenting;
  const change = (id: string, to: (comment: Comment) => Comment): void => {
    editor.comment((all) => all.map((one) => (one.id === id ? to(one) : one)));
  };
  const headRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // The one whose sign was pressed may be further down
    if (open !== undefined)
      listRef.current?.querySelector('[data-open]')?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  const written = (): void => {
    setDraft(undefined);
    headRef.current?.querySelector('button')?.focus();
  };
  const isWaiting = editor.state().tool === 'comment';
  return (
    <>
      <div ref={headRef} className={s['head']}>
        <h3 className={s['title']}>{words.comments}</h3>
        {author === undefined ? null : (
          <Button size="s" aria-pressed={isWaiting} onClick={begin}>
            {words.addComment}
          </Button>
        )}
        <div role="status">{isWaiting ? <Muted>{words.commentWhere}</Muted> : null}</div>
        {author === undefined || draft === undefined ? null : (
          <Write
            begins
            label={words.commentText}
            send={words.sendComment}
            cancel={words.cancel}
            onCancel={written}
            onSend={(text) => {
              const comment = { ...remarkOf(author, text), ...draft, replies: [] };
              editor.comment((all) => [...all, comment]);
              written();
              setOpen(comment.id);
            }}
          />
        )}
        {editor.page().comments?.some(({ done }) => done === true) === true ? (
          <Choice type="checkbox" checked={settled} onChange={setSettled}>
            {words.showSettled}
          </Choice>
        ) : null}
      </div>
      {shown.length === 0 && draft === undefined ? (
        <div className={s['comment']}>
          <Muted>{words.noComments}</Muted>
        </div>
      ) : null}
      <ul ref={listRef} className={s['list']} aria-label={words.comments}>
        {shown.map(({ comment, sign }) => {
          const { id, done, replies, by } = comment;
          const isOpen = id === open;
          return (
            <li key={id} className={s['comment']} data-comment={id} data-open={isOpen || undefined}>
              <Tool
                className={s['open']}
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? undefined : id)}
              >
                <Said
                  remark={comment}
                  locale={locale}
                  before={
                    <>
                      <Badge>{sign}</Badge>
                      {done === true ? <Badge>{words.settled}</Badge> : null}
                    </>
                  }
                />
              </Tool>
              {replies.length === 0 || !isOpen ? null : (
                <ul className={s['replies']}>
                  {replies.map((reply) => (
                    <li key={reply.id}>
                      <Said remark={reply} locale={locale} />
                    </li>
                  ))}
                </ul>
              )}
              {!isOpen || author === undefined ? null : (
                <>
                  <Write
                    label={words.replyText}
                    send={words.sendReply}
                    onSend={(text) => {
                      const reply = remarkOf(author, text);
                      change(id, (one) => ({ ...one, replies: [...one.replies, reply] }));
                    }}
                  />
                  <div className={s['actions']}>
                    <Button
                      size="s"
                      onClick={() => {
                        const next = done === true ? undefined : true;
                        change(id, (one) => ({ ...one, done: next }));
                      }}
                    >
                      {done === true ? words.reopen : words.settle}
                    </Button>
                    {by === author ? (
                      <Delete
                        words={words}
                        onDelete={() => editor.comment((all) => all.filter((one) => one.id !== id))}
                      />
                    ) : null}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
