/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Button, CopyButton, Link, Tool, UiProvider, ja, zhHans } from '@najimu/ui/preact';

import { useEffect, useMemo, useState } from '#jsx';

import { changesFrom } from '../../core/src/comparing';
import { pointTo } from '../../core/src/pointing';
import type { Told } from '../fill';
import { Changes } from './changes';
import type { Listed, Look } from './look';
import { Talk } from './talk';
import type { Language, Words } from './words';

import s from './view.module.css';

export type ViewProps = {
  language: Language;
  words: Words;
  told: Told;
  look: Look;
  /** The drawing that the reader has seen, when that is another one. */
  earlier: Listed | undefined;
  /** Is told that the reader has seen what is not the same. */
  onSeen: () => void;
  /** Calls it whenever something else is seen of the drawing. */
  watch: (see: () => void) => void;
};

/** What the parts of Najimu say themselves. */
const WORDS = { ja, 'zh-Hans': zhHans };
/** The color of meguri. */
const TOKENS = { accent: { light: '#5b5bd6', dark: '#8f8ff0' } };

/** What stands above the drawing. */
export function View({ language, words, told, look, earlier, onSeen, watch }: ViewProps) {
  const { viewer, drawing } = look;
  const { pages } = drawing;
  const [, setDrawn] = useState(0);
  const [isRead, setIsRead] = useState(false);
  const changes = useMemo(
    () =>
      earlier === undefined || isRead
        ? []
        : changesFrom({ ...earlier, kept: undefined }, { ...drawing, kept: undefined }),
    [earlier, drawing, isRead],
  );
  useEffect(() => watch(() => setDrawn((count) => count + 1)), [watch]);
  useEffect(() => {
    viewer.frame(
      changes.flatMap(({ page, id, kind }) =>
        kind === 'gone' ? [] : [{ page: pages.findIndex((one) => one.id === page), id, kind }],
      ),
    );
  }, [viewer, pages, changes]);
  const changed = new Set(changes.map(({ page }) => page));
  const page = pages[viewer.at()];
  const chosen = viewer.chosen();
  return (
    <UiProvider locale={language} theme="system" tokens={TOKENS} words={WORDS}>
      <div className={s['view']}>
        <header className={s['head']}>
          {told.home === undefined ? null : (
            <Link href={told.home} rel="up" aria-label={words.home}>
              ←
            </Link>
          )}
          <h1 className={s['name']}>{told.name}</h1>
          <Button size="s" emphasis="quiet" onClick={() => viewer.fit()}>
            {words.fit}
          </Button>
          {/* With nothing chosen it is all of the page */}
          {page === undefined ? null : (
            <CopyButton
              text={pointTo(page, chosen === undefined ? [] : [chosen.id], { file: told.name })}
              label={words.point}
              copiedLabel={words.pointed}
            />
          )}
          {told.link === undefined ? null : (
            <Link href={told.link} target="_blank" rel="noreferrer">
              {words.edit}
            </Link>
          )}
        </header>
        {earlier === undefined ? null : (
          <Changes
            look={look}
            words={words}
            changes={changes}
            earlier={earlier}
            onSeen={() => {
              setIsRead(true);
              onSeen();
            }}
          />
        )}
        <Talk look={look} words={words} />
        {pages.length < 2 ? null : (
          <nav className={s['pages']} aria-label={words.pages}>
            {pages.map(({ id, name }, at) => (
              <Tool
                key={id}
                className={s['page']}
                active={at === viewer.at()}
                aria-current={at === viewer.at() ? 'page' : undefined}
                onClick={() => viewer.show(at)}
              >
                {name}
                {changed.has(id) ? (
                  <span className={s['mark']} role="img" aria-label={words.kinds.changed} />
                ) : null}
              </Tool>
            ))}
          </nav>
        )}
      </div>
    </UiProvider>
  );
}
