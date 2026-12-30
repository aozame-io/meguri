/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  openComments,
  type Comment,
  type Editor,
  type Remark,
  type Standing,
} from '@meguri-dev/core';
import { newId } from '@meguri-dev/core/internal';

import { useEffect, useRef } from '#jsx';
import { Button, Choice, CopyButton, Heading, Muted, TextField } from '#najimu-ui';

import { CommentCard } from './commentCard';
import { Write } from './commentWrite';
import { valueOf, type FieldEvent } from './events';
import { ChooseRow } from './fields';
import type { Commenting } from './useComments';
import type { DiagramWords } from './words';

import s from './comments.module.css';

const remarkOf = (by: string, text: string, as: Standing | undefined): Remark => ({
  id: newId(),
  by,
  at: new Date().toISOString(),
  text,
  ...(as === undefined ? {} : { as }),
});
/** With a decision the talk is over. */
const doneBy = (as: Standing | undefined) => (as === 'decision' ? { done: true } : {});

export type CommentsPanelProps = {
  editor: Editor;
  words: DiagramWords;
  locale: string;
  /** Who writes. Without one, the comments are only read. */
  author: string | undefined;
  commenting: Commenting;
  /** Where the drawing is, for an AI that is given the comments. */
  file: string | undefined;
};

/** What people say about the drawing: one entry for each sign on it, with the replies to it. */
export function CommentsPanel(props: CommentsPanelProps) {
  const { editor, words, locale, author, commenting, file } = props;
  const { shown, open, setOpen, draft, setDraft, begin, sieve } = commenting;
  const change = (id: string, to: (comment: Comment) => Comment | undefined): void => {
    editor.comment((all) => all.flatMap((one) => (one.id === id ? (to(one) ?? []) : one)));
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
  const here = editor.page();
  const isWaiting = editor.state().tool === 'comment';
  const hasSome = editor.diagram().pages.some(({ comments = [] }) => comments.length > 0);
  return (
    <>
      <div ref={headRef} className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.comments}
        </Heading>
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
            otherwise={words}
            onSend={(text, as) => {
              const own = { ...remarkOf(author, text, as), ...doneBy(as) };
              const comment = { ...own, ...draft, replies: [] };
              editor.comment((all) => [...all, comment]);
              written();
              setOpen(comment.id);
            }}
          />
        )}
        {openComments(editor.diagram()) === '' ? null : (
          <CopyButton
            text={() => openComments(editor.diagram(), { file })}
            label={words.copyComments}
          />
        )}
        {hasSome ? <SieveRows editor={editor} words={words} commenting={commenting} /> : null}
      </div>
      {shown.length === 0 && draft === undefined ? (
        <div className={s['comment']}>
          <Muted>{(here.comments ?? []).length > 0 ? words.noneFound : words.noComments}</Muted>
        </div>
      ) : null}
      <ul ref={listRef} className={s['list']} aria-label={words.comments}>
        {shown.map(({ comment, sign, page }) => {
          const { id } = comment;
          const isOpen = id === open && page.id === here.id;
          return (
            <CommentCard
              key={id}
              comment={comment}
              sign={sign}
              page={sieve.everywhere ? page.name : undefined}
              words={words}
              locale={locale}
              author={author}
              isOpen={isOpen}
              onOpen={() => setOpen(isOpen ? undefined : id, page.id)}
              onReply={(text, as) => {
                if (author === undefined) return;
                const reply = remarkOf(author, text, as);
                change(id, (one) => ({
                  ...one,
                  ...doneBy(as),
                  replies: [...one.replies, reply],
                }));
              }}
              onChange={(next) => change(id, () => next)}
            />
          );
        })}
      </ul>
      {shown.length > 0 && author !== undefined ? (
        <div className={s['comment']}>
          <Muted>{words.movePin}</Muted>
        </div>
      ) : null}
    </>
  );
}

type SieveProps = { editor: Editor; words: DiagramWords; commenting: Commenting };
/** Which of them are listed. Each of these is there only where it makes a difference. */
function SieveRows({ editor, words, commenting }: SieveProps) {
  const { sieve, setSieve } = commenting;
  const { pages } = editor.diagram();
  const { comments: own = [] } = editor.page();
  const all = sieve.everywhere ? pages.flatMap(({ comments = [] }) => comments) : own;
  const names = [
    ...new Set(all.flatMap(({ by, replies }) => [by, ...replies.map((one) => one.by)])),
  ].toSorted((a, b) => a.localeCompare(b));
  const { by } = sieve;
  const people = by === undefined || names.includes(by) ? names : [...names, by];
  const others = pages.some(
    ({ id, comments = [] }) => id !== editor.page().id && comments.length > 0,
  );
  return (
    <div className={s['sieve']}>
      <TextField
        type="search"
        aria-label={words.findComments}
        placeholder={words.findComments}
        defaultValue={sieve.text}
        onInput={(event: FieldEvent) => setSieve({ text: valueOf(event) })}
      />
      {people.length < 2 && by === undefined ? null : (
        <ChooseRow
          label={words.commentsOf}
          value={by === undefined ? '' : `=${by}`}
          options={[['', words.everybody], ...people.map((name) => [`=${name}`, name] as const)]}
          onChange={(name) => setSieve({ by: name === '' ? undefined : name.slice(1) })}
        />
      )}
      {others || sieve.everywhere ? (
        <Choice
          type="checkbox"
          checked={sieve.everywhere}
          onChange={(everywhere: boolean) => setSieve({ everywhere })}
        >
          {words.allPages}
        </Choice>
      ) : null}
      {all.some(({ done }) => done === true) ? (
        <Choice
          type="checkbox"
          checked={sieve.settled}
          onChange={(settled: boolean) => setSieve({ settled })}
        >
          {words.showSettled}
        </Choice>
      ) : null}
    </div>
  );
}
