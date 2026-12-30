/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { useState, type ReactNode } from '#jsx';
import { Button, Muted } from '#najimu-ui';

import { cx } from './cx';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/**
 * The parts of the format panel. Those that are marked by `restIf` are left out until all are asked for: they stay in the
 * document, so that the window that finds an action by its name knows them. It is remembered for what is chosen next.
 */
export function Parts({
  words,
  isPage,
  children,
}: {
  words: DiagramWords;
  isPage: boolean;
  children: ReactNode;
}) {
  const [all, setAll] = useState(false);
  return (
    <div className={cx(s['parts'], !all && s['is-few'])}>
      {children}
      <section className={cx(s['part'], s['more'])} aria-label={words.moreSettings}>
        <Button data-more="" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? words.fewerSettings : words.moreSettings}
        </Button>
        {all ? null : <Muted>{isPage ? words.morePage : words.moreThing}</Muted>}
      </section>
    </div>
  );
}
