/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** The name of the drawing and what is done with it: in the bar of the editor, or above the list. */
import { HomeIcon } from '@najimu/icons/preact';
import { Button, Heading, InlineEdit, ToolButton } from '@najimu/ui/preact';
import type { Pwa } from '@okeru/pwa';

import type { Session, State } from './sessionState';
import type { Words } from './words';

import s from './app.module.css';

export type HeadProps = {
  state: State;
  session: Session;
  words: Words;
  title: string;
  pwa: Pick<Pwa, 'get' | 'install' | 'update'>;
  /** What `pwa` says now. */
  browser: ReturnType<Pwa['get']>;
  /** Whether the app keeps the drawings. */
  hasList: boolean;
  explained: boolean;
  /** Tells how it is installed where no button can do that. */
  onExplain: () => void;
};

/** Beside the name: what became of the drawing. */
function statusOf(state: State, words: Words): string {
  const { edited, inFile, outside } = state;
  if (edited && (inFile || state.kept === false)) return words.edited;
  if (outside !== undefined) return words.taken;
  if (inFile) return words.saved;
  return state.kept === true ? words.kept : '';
}

/** Where the reader is. */
export function HeadStart({ state, session, words, title, hasList }: HeadProps) {
  const { atList, inFile, name } = state;
  return (
    <div className={s['start']}>
      {atList || !hasList ? null : (
        <ToolButton icon={<HomeIcon />} label={words.list} onClick={() => session.list()} />
      )}
      <Heading level={1} className={s['name']}>
        {atList || inFile ? (
          title
        ) : (
          <InlineEdit
            label={words.name}
            value={name ?? ''}
            placeholder={words.untitled}
            editLabel={() => words.rename}
            onSave={(next) => session.rename(next)}
          />
        )}
      </Heading>
      <span className={s['edited']} role="status">
        {statusOf(state, words)}
      </span>
    </div>
  );
}

/** What is done most: the rest is in the File menu. */
export function HeadEnd(props: HeadProps) {
  const { state, session, words, pwa, explained } = props;
  const { atList, current, edited, fromLink, inFile, name } = state;
  const { way, ready } = props.browser;
  return (
    <div className={s['end']}>
      {atList || state.before === undefined ? null : (
        <Button size="s" onClick={() => session.review(!state.reviews)}>
          {state.reviews ? words.reviewed : words.review}
        </Button>
      )}
      {way === 'prompt' ? (
        <Button size="s" onClick={() => void pwa.install()}>
          {words.install}
        </Button>
      ) : null}
      {/* Safari on an iPhone or an iPad has no window that a button could open */}
      {way === 'ios' ? (
        <Button size="s" emphasis="quiet" aria-expanded={explained} onClick={props.onExplain}>
          {words.install}
        </Button>
      ) : null}
      {/* It loads the page anew, without the file. With one open, the next start brings the new version */}
      {ready && (atList || (name === undefined && current === undefined && !edited)) ? (
        <Button size="s" emphasis="strong" onClick={() => pwa.update()}>
          {words.update}
        </Button>
      ) : null}
      {atList ? (
        <>
          <Button size="s" onClick={() => session.open()}>
            {words.open}
          </Button>
          <Button size="s" emphasis="strong" onClick={() => session.create()}>
            {words.create}
          </Button>
        </>
      ) : null}
      {!atList && inFile && edited ? (
        <Button size="s" onClick={() => void session.save()}>
          {words.save}
        </Button>
      ) : null}
      {/* There is something in it */}
      {!atList && (current !== undefined || fromLink) ? (
        <Button size="s" emphasis="strong" onClick={() => session.lay('link')}>
          {words.share}
        </Button>
      ) : null}
    </div>
  );
}
