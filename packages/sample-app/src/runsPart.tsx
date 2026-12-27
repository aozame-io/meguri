/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What goes through the flows, on a board: all of it, what waits for who uses the app, or what they began. */
import { Badge, Link, Muted, Table as Grid } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';

import { waitsFor } from './flow';
import { linkTo } from './route';
import { nameOf, stateOf, toneOf } from './state';
import type { Member, Run } from './store';
import type { Kept } from './useKept';
import { isFor } from './user';
import { lang, OPEN, say } from './words';

type Props = {
  title: string;
  data: StepData;
  kept: Pick<Kept, 'runs' | 'flows' | 'organization'>;
  user: Member | undefined;
  /** The board that the way back leads to. Left out where nothing can be opened. */
  board: string | undefined;
};
export function RunsPart({ title, data, kept, user, board }: Props) {
  const { runs, flows, organization } = kept;
  const { whose = '', flow = '' } = data;
  const isAsked = (run: Run): boolean => {
    if (flow !== '' && run.flow !== flow) return false;
    if (whose === 'mine') return user !== undefined && run.by === user.name;
    const who = waitsFor(run);
    return whose !== 'waiting' || (who !== undefined && isFor(organization, user, who));
  };
  const shown = runs.filter(isAsked).toReversed();
  if (shown.length === 0)
    return <Muted>{say('There is nothing now.', 'いまはありません。')}</Muted>;
  return (
    <Grid label={title}>
      <thead>
        <tr>
          <th scope="col">{say('What', '件名')}</th>
          <th scope="col">{say('State', '状態')}</th>
          {whose !== 'mine' && <th scope="col">{say('Begun by', '送信した人')}</th>}
          <th scope="col">{say('Day', '送信した日')}</th>
          <th scope="col">{say('Flow', 'フロー')}</th>
        </tr>
      </thead>
      <tbody>
        {shown.map((run) => {
          const name = nameOf(run);
          return (
            <tr key={run.id}>
              <td>
                {board === undefined ? (
                  name
                ) : (
                  <Link
                    href={linkTo({
                      part: 'flow',
                      id: run.flow,
                      view: 'run',
                      more: [run.id, board],
                    })}
                    aria-label={`${OPEN}: ${name}`}
                  >
                    {name}
                  </Link>
                )}
              </td>
              <td>
                <Badge tone={toneOf(run)}>{stateOf(run)}</Badge>
              </td>
              {whose !== 'mine' && <td>{run.by ?? '—'}</td>}
              <td>{new Date(run.at).toLocaleDateString(lang)}</td>
              <td>{flows[run.flow]?.name ?? '—'}</td>
            </tr>
          );
        })}
      </tbody>
    </Grid>
  );
}
