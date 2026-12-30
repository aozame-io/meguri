/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Comment, Remark, Standing } from '@meguri-dev/core';
import { decisionOf } from '@meguri-dev/core/internal';

import { useState, type ReactNode } from '#jsx';
import { Badge, Button, RelativeTime, RowButton } from '#najimu-ui';

import { Write } from './commentWrite';
import type { DiagramWords } from './words';

import s from './comments.module.css';

type SaidProps = { remark: Remark; locale: string; words: DiagramWords; before?: ReactNode };
function Said({ remark, locale, words, before }: SaidProps) {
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
        {remark.as === undefined ? null : <Badge>{words.standings[remark.as]}</Badge>}
        {remark.edited === true ? <span className={s['time']}>{words.edited}</span> : null}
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
      emphasis="quiet"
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

type OwnProps = {
  remark: Remark;
  words: DiagramWords;
  onEdit: (text: string) => void;
  onDelete: () => void;
};
/** What one can do with what one wrote oneself. */
function Own({ remark, words, onEdit, onDelete }: OwnProps) {
  const [edits, setEdits] = useState(false);
  if (edits)
    return (
      <Write
        begins
        text={remark.text}
        label={words.commentText}
        send={words.keepComment}
        cancel={words.cancel}
        onCancel={() => setEdits(false)}
        onSend={(text) => {
          if (text !== remark.text) onEdit(text);
          setEdits(false);
        }}
      />
    );
  return (
    <div className={s['actions']}>
      <Button size="s" emphasis="quiet" onClick={() => setEdits(true)}>
        {words.editComment}
      </Button>
      <Delete words={words} onDelete={onDelete} />
    </div>
  );
}

export type CommentCardProps = {
  comment: Comment;
  sign: string;
  /** The page that it is on, when others are listed too. */
  page: string | undefined;
  words: DiagramWords;
  locale: string;
  author: string | undefined;
  isOpen: boolean;
  onOpen: () => void;
  onReply: (text: string, as?: Standing) => void;
  /** Another state of it, or none any more. */
  onChange: (next: Comment | undefined) => void;
};
/** One comment, and when it is open, the replies and what can be done with it. */
export function CommentCard(props: CommentCardProps) {
  const { comment, sign, page, words, locale, author, isOpen, onOpen, onReply, onChange } = props;
  const { id, done, replies, by } = comment;
  const decision = done === true ? decisionOf(comment) : undefined;
  // Closed, it says what came out of it. Open, that is among the replies
  const outcome = isOpen || decision === comment ? undefined : decision;
  return (
    <li className={s['comment']} data-comment={id} data-open={isOpen || undefined}>
      <RowButton
        className={s['open']}
        aria-expanded={isOpen}
        onClick={onOpen}
        title={
          <>
            <Said
              remark={comment}
              locale={locale}
              words={words}
              before={
                <>
                  <Badge>{sign}</Badge>
                  {page === undefined ? null : (
                    <span className={s['time']}>{words.onPage(page)}</span>
                  )}
                  {done === true && (isOpen || decision === undefined) ? (
                    <Badge>{words.settled}</Badge>
                  ) : null}
                </>
              }
            />
            {outcome === undefined ? null : (
              <span className={s['outcome']}>
                <Badge>{words.standings.decision}</Badge> {outcome.text}
              </span>
            )}
          </>
        }
      />
      {!isOpen || by !== author ? null : (
        <Own
          remark={comment}
          words={words}
          onEdit={(text) => onChange({ ...comment, text, edited: true })}
          onDelete={() => onChange(undefined)}
        />
      )}
      {replies.length === 0 || !isOpen ? null : (
        <ul className={s['replies']}>
          {replies.map((reply) => (
            <li key={reply.id}>
              <Said remark={reply} locale={locale} words={words} />
              {reply.by === author ? (
                <Own
                  remark={reply}
                  words={words}
                  onEdit={(text) => {
                    const next = { ...reply, text, edited: true };
                    onChange({
                      ...comment,
                      replies: replies.map((one) => (one.id === reply.id ? next : one)),
                    });
                  }}
                  onDelete={() =>
                    onChange({ ...comment, replies: replies.filter((one) => one.id !== reply.id) })
                  }
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {!isOpen || author === undefined ? null : (
        <>
          <Write
            label={words.replyText}
            send={words.sendReply}
            otherwise={words}
            onSend={onReply}
          />
          <div className={s['actions']}>
            <Button
              size="s"
              onClick={() => onChange({ ...comment, done: done === true ? undefined : true })}
            >
              {done === true ? words.reopen : words.settle}
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
