/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The boards, on a board: those to fill in and send, or all of them. */
import { ButtonLink, Muted } from '@najimu/ui/preact';
import { formOf } from 'meguri/preact';

import { BUTTON } from './form';
import { linkTo } from './route';
import type { Member } from './store';
import type { Board, Kept } from './useKept';
import { isFor } from './user';
import { say } from './words';

type Props = {
  title: string;
  which: string | undefined;
  kept: Pick<Kept, 'boards' | 'flows' | 'organization'>;
  user: Member | undefined;
  /** The one that it is on. That is no place to go to. */
  board: string | undefined;
};
export function BoardsPart({ title, which, kept, user, board }: Props) {
  const { boards, flows, organization } = kept;
  const canSend = ({ form }: Board): boolean =>
    formOf(form).fields.some(
      ({ kind, data }) =>
        kind === BUTTON &&
        Object.hasOwn(flows, data['flow'] ?? '') &&
        isFor(organization, user, data['for']),
    );
  const shown = Object.entries(boards).filter(
    ([id, one]) => id !== board && (which === 'all' || canSend(one)),
  );
  if (shown.length === 0) return <Muted>{say('There is no board yet.', 'まだありません。')}</Muted>;
  return (
    <ul className="choices" aria-label={title}>
      {shown.map(([id, { name }]) => (
        <li key={id}>
          <ButtonLink href={linkTo({ part: 'board', id })}>{name}</ButtonLink>
        </li>
      ))}
    </ul>
  );
}
