/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** What was decided about the drawing and why, with what was said against it. */
import type { Comment, Page, Stage } from '@meguri-dev/core';
import { Disclosure, Tool } from '@najimu/ui/preact';

import { decisionOf } from '../../core/src/comment';
import { nameOf } from './naming';
import type { Words } from './words';

import s from './view.module.css';

type Decided = { readonly page: Page; readonly comment: Comment; readonly text: string };
type DecisionsProps = { stage: Stage; words: Words };

export function Decisions({ stage: { editor, commands }, words }: DecisionsProps) {
  const diagram = editor.diagram();
  const all = diagram.pages.flatMap((page) =>
    (page.comments ?? []).flatMap((comment): Decided[] => {
      const decision = decisionOf(comment);
      return decision === undefined ? [] : [{ page, comment, text: decision.text }];
    }),
  );
  if (all.length === 0) return null;
  const goTo = ({ page, comment }: Decided): void => {
    if (editor.page().id !== page.id) commands.openPage(page.id);
    if (comment.on !== undefined) editor.select([comment.on]);
    commands.show();
  };
  return (
    <div className={s['changes']}>
      <div className={s['list']}>
        <Disclosure title={words.decisions(all.length)}>
          <ul className={s['things']}>
            {all.map((one) => {
              const { page, comment, text } = one;
              const on = page.things.find(({ id }) => id === comment.on);
              const against = [comment, ...comment.replies].filter(({ as }) => as === 'objection');
              return (
                <li key={comment.id}>
                  <Tool className={s['thing']} onClick={() => goTo(one)}>
                    <span>
                      {on === undefined ? null : <b>{nameOf(on, diagram, words)}: </b>}
                      {text}
                      {against.map(({ id, text: said }) => (
                        <span key={id} className={s['row']}>
                          {words.objection}: {said}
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
