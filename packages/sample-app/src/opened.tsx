/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A board as it opens: one whose buttons only change what is there begins with the rows to choose from. */
import { formOf, workflowOf } from 'meguri/preact';
import type { ComponentProps } from 'preact';
import { useMemo } from 'preact/hooks';

import { Filling } from './board';
import { asideIn, BUTTON } from './form';
import { Shown } from './shown';
import { openedFor } from './waits';

type Props = Omit<ComponentProps<typeof Filling>, 'open' | 'onDone'> & { id: string };
export function Opened({ id, ...props }: Props) {
  const { board, kept, tables } = props;
  const { flows } = kept;
  const table = useMemo(() => {
    const begun = formOf(board.form)
      .fields.filter(({ kind }) => kind === BUTTON)
      .flatMap(({ data }) => {
        const flow = flows[data['flow'] ?? ''];
        return flow === undefined
          ? []
          : [openedFor(workflowOf(flow.drawing), data['answer'] ?? '', tables)[0]];
      });
    return begun.includes(undefined) ? undefined : begun[0];
  }, [board, flows, tables]);
  if (table === undefined) return <Filling {...props} />;
  const { library, user, hrefFor } = props;
  return (
    <div className="form">
      <div className="shown">
        <Shown
          part={{
            kind: 'rows',
            text: table.title,
            data: { table: table.id, opens: id, hides: asideIn(table) },
          }}
          library={library}
          kept={kept}
          user={user}
          {...(hrefFor !== undefined && { hrefFor })}
        />
      </div>
    </div>
  );
}
