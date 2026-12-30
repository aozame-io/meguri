/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** What people and the AI wrote on the drawing: what is still open, and what was decided and why. */
import type { Comment, Page, Stage } from '@meguri-dev/core';
import { Disclosure, Tool } from '@najimu/ui/preact';

import { decisionOf } from '../../core/src/comment';
import { nameOf } from './naming';
import type { Words } from './words';

import s from './view.module.css';

type Row = { readonly id: string; readonly text: string };
type Entry = Row & {
  readonly page: Page;
  readonly comment: Comment;
  readonly rows: readonly Row[];
};
type TalkProps = { stage: Stage; words: Words };

export function Talk({ stage, words }: TalkProps) {
  const all = stage.editor
    .diagram()
    .pages.flatMap((page) => (page.comments ?? []).map((comment) => ({ page, comment })));
  const open = all.flatMap(({ page, comment }): Entry[] => {
    if (comment.done === true || decisionOf(comment) !== undefined) return [];
    const [first, ...rows] = [comment, ...comment.replies].map(({ id, by, text }) => ({
      id,
      text: `${by}: ${text}`,
    }));
    return first === undefined ? [] : [{ ...first, page, comment, rows }];
  });
  const decided = all.flatMap(({ page, comment }): Entry[] => {
    const decision = decisionOf(comment);
    if (decision === undefined) return [];
    const rows = [comment, ...comment.replies]
      .filter((one) => one.as === 'objection')
      .map(({ id, text }) => ({ id, text: `${words.objection}: ${text}` }));
    return [{ id: comment.id, text: decision.text, page, comment, rows }];
  });
  return (
    <>
      <Entries title={words.open(open.length)} entries={open} stage={stage} words={words} />
      <Entries
        title={words.decisions(decided.length)}
        entries={decided}
        stage={stage}
        words={words}
      />
    </>
  );
}

type EntriesProps = TalkProps & { title: string; entries: readonly Entry[] };
function Entries({ title, entries, stage: { editor, commands }, words }: EntriesProps) {
  if (entries.length === 0) return null;
  const goTo = ({ page, comment }: Entry): void => {
    if (editor.page().id !== page.id) commands.openPage(page.id);
    if (comment.on !== undefined) editor.select([comment.on]);
    commands.show();
  };
  return (
    <div className={s['changes']}>
      <div className={s['list']}>
        <Disclosure title={title}>
          <ul className={s['things']}>
            {entries.map((entry) => {
              const { id, page, comment, text, rows } = entry;
              const on = page.things.find((one) => one.id === comment.on);
              return (
                <li key={id}>
                  <Tool className={s['thing']} onClick={() => goTo(entry)}>
                    <span>
                      {on === undefined ? null : <b>{nameOf(on, editor.diagram(), words)}: </b>}
                      {text}
                      {rows.map((row) => (
                        <span key={row.id} className={s['row']}>
                          {row.text}
                        </span>
                      ))}
                    </span>
                  </Tool>
                </li>
              );
            })}
          </ul>
        </Disclosure>
      </div>
    </div>
  );
}
