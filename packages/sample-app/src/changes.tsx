/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Heading } from '@najimu/ui/preact';

import type { Change } from './store';
import { say } from './words';

const KINDS = [
  { kind: 'gone', title: say('Deleted', '消えるもの') },
  { kind: 'other', title: say('Changed', '変わるもの') },
  { kind: 'added', title: say('New', '増えるもの') },
] as const;

/** All that becomes of the database, before it does. What is lost comes first. */
export function Changes({ all }: { all: readonly Change[] }) {
  return (
    <>
      {KINDS.map(({ kind, title }) => {
        const own = all.filter((one) => one.kind === kind);
        return own.length === 0 ? null : (
          <section key={kind}>
            <Heading level={3}>{title}</Heading>
            <ul>
              {own.map(({ text }) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
