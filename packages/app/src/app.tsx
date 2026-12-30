/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { aws } from '@meguri-dev/aws-icons';
import { Button, Heading, InlineEdit, Notice, UiProvider, ja, zhHans } from '@najimu/ui/preact';
import type { Pwa } from '@okeru/pwa';
import { mathjax } from 'meguri/math';
import { DiagramEditor, type Diagram } from 'meguri/preact';

import { useEffect, useState } from '#jsx';

import { Asking } from './asking';
import { FileOf, fittingOf } from './checked';
import { DrawingList } from './drawingList';
import { formOf, isToldFile } from './format';
import { HistoryView } from './historyView';
import { CATALOGS, keep, keepOpen, kept, OPEN_SHAPES } from './kept';
import { LinkDialog } from './linkDialog';
import { platform } from './platform';
import type { Session, State } from './sessionState';
import type { Shelf } from './shelf';
import { useCatalogCopies } from './useCatalogCopies';
import { useFolder } from './useFolder';
import { useOwnShapes } from './useOwnShapes';
import type { Language, Words } from './words';

import s from './app.module.css';

export type AppProps = {
  language: Language;
  words: Words;
  session: Session;
  /** Where the app keeps the drawings. Missing where it keeps none. */
  shelf?: Shelf;
  /** Whether it can be installed, or has a newer version. */
  pwa: Pick<Pwa, 'get' | 'subscribe' | 'install' | 'update'>;
};

/** What the parts of Najimu say themselves, such as the name of a button that closes. */
const WORDS = { ja, 'zh-Hans': zhHans };
/** The color of meguri. */
const TOKENS = { accent: { light: '#5b5bd6', dark: '#8f8ff0' } };
const ICON_SETS = [aws];

/** The keys of the file buttons, also while the focus is outside the drawing. */
function onKey(session: Session, event: KeyboardEvent): void {
  // On the drawing the editor has saved already
  if (
    session.state().over !== undefined ||
    event.defaultPrevented ||
    event.altKey ||
    !(event.ctrlKey || event.metaKey)
  )
    return;
  const key = event.key.toLowerCase();
  if (key === 's' && !session.state().atList)
    void (event.shiftKey ? session.saveAs() : session.save());
  else if (key === 'o' && !event.shiftKey) session.open();
  else return;
  event.preventDefault();
}

/** Beside the name: what became of the drawing. */
function statusOf(state: State, words: Words): string {
  const { edited, inFile, outside } = state;
  if (edited && (inFile || state.kept === false)) return words.edited;
  if (outside !== undefined) return words.taken;
  return !inFile && state.kept === true ? words.kept : '';
}

/** The app: the name of the file and what is done with it, above the editor. */
export function App({ language, words, session, shelf, pwa }: AppProps) {
  const [state, setState] = useState(session.state());
  const [explained, setExplained] = useState(false);
  const ofComputer = useCatalogCopies();
  const [catalogUrls, setCatalogUrls] = useState(() => kept(CATALOGS) ?? []);
  const [openShapes, setOpenShapes] = useState(() => kept(OPEN_SHAPES));
  const [ownShapes, setOwnShapes] = useOwnShapes();
  /** The file whose note was closed. */
  const [noted, setNoted] = useState<Diagram | undefined>(undefined);
  const [browser, setBrowser] = useState(pwa.get());
  const { name, opened, edited, question, failed, inFile, atList, entries, current } = state;
  const { over } = state;
  /** It is still as it came with a link. */
  const isLinked = state.fromLink && current === undefined;
  /** There is something in it. */
  const canShare = current !== undefined || isLinked;
  /** Nobody else keeps it. */
  const isOwn = inFile || state.kept === false;
  const isWaiting = edited && isOwn;
  const { way, ready } = browser;
  const ofFolder = useFolder(entries, atList);
  const title = atList ? words.drawings : (name ?? words.untitled);

  useEffect(() => {
    document.title = `${isWaiting ? '• ' : ''}${title} – ${words.app}`;
  }, [isWaiting, title, words]);
  useEffect(() => keepOpen(current), [current]);
  useEffect(() => {
    if (!isLinked) return undefined;
    // A page that is loaded anew shows it again, until something else is open
    return () => history.replaceState(null, '', location.pathname + location.search);
  }, [isLinked]);
  useEffect(() => {
    session.watch(setState);
    // It may have gone on since this was drawn first
    setState(session.state());
    const keys = (event: KeyboardEvent): void => onKey(session, event);
    const leave = (event: BeforeUnloadEvent): void => {
      if (!session.state().edited) return;
      event.preventDefault();
      // While the reader answers, what the app keeps itself is kept
      void session.keep();
    };
    addEventListener('keydown', keys);
    addEventListener('beforeunload', leave);
    platform().launchQueue?.setConsumer(({ files }) => {
      const [first] = fittingOf(FileOf, files) ?? [];
      if (first !== undefined) session.launch(first);
    });
    return () => {
      removeEventListener('keydown', keys);
      removeEventListener('beforeunload', leave);
    };
  }, [session]);
  useEffect(() => pwa.subscribe(setBrowser), [pwa]);

  return (
    <UiProvider locale={language} theme="system" tokens={TOKENS} words={WORDS}>
      <main className={s['app']}>
        {/* The drawing stays as it is below the history, with all that can be undone */}
        <div className={s['under']} inert={over === 'history'}>
          <header className={s['head']}>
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
            {state.before === undefined ? null : (
              <Button size="s" onClick={() => session.review(!state.reviews)}>
                {state.reviews ? words.reviewed : words.review}
              </Button>
            )}
            {atList || shelf === undefined ? null : (
              <Button size="s" emphasis="quiet" onClick={() => session.list()}>
                {words.list}
              </Button>
            )}
            {/* On a phone there is no room for it: the list has it too */}
            {current === undefined ? null : (
              <Button
                size="s"
                emphasis="quiet"
                className={s['wide']}
                onClick={() => session.lay('history')}
              >
                {words.history}
              </Button>
            )}
            {canShare ? (
              <Button size="s" emphasis="quiet" onClick={() => session.lay('link')}>
                {words.share}
              </Button>
            ) : null}
            <Button size="s" emphasis="quiet" onClick={() => session.create()}>
              {words.create}
            </Button>
            <Button size="s" emphasis="quiet" onClick={() => session.open()}>
              {words.open}
            </Button>
            {atList ? null : (
              <Button
                size="s"
                emphasis="quiet"
                // What is shared can be saved as a file there too
                className={canShare && !inFile ? s['wide'] : undefined}
                onClick={() => void session.save()}
              >
                {inFile ? words.save : words.saveFile}
              </Button>
            )}
            {inFile ? (
              <Button size="s" emphasis="quiet" onClick={() => void session.saveAs()}>
                {words.saveAs}
              </Button>
            ) : null}
            {way === 'prompt' ? (
              <Button size="s" emphasis="strong" onClick={() => void pwa.install()}>
                {words.install}
              </Button>
            ) : null}
            {/* Safari on an iPhone or an iPad has no window that a button could open */}
            {way === 'ios' ? (
              <Button
                size="s"
                emphasis="quiet"
                aria-expanded={explained}
                onClick={() => setExplained(!explained)}
              >
                {words.install}
              </Button>
            ) : null}
            {/* It loads the page anew, without the file. With one open, the next start brings the new version */}
            {ready && (atList || (name === undefined && current === undefined && !edited)) ? (
              <Button size="s" emphasis="strong" onClick={() => pwa.update()}>
                {words.update}
              </Button>
            ) : null}
          </header>
          {way === 'ios' && explained ? (
            <Notice onClose={() => setExplained(false)}>{words.installByHand}</Notice>
          ) : null}
          {failed === undefined ? null : (
            <Notice tone="danger" alert onClose={() => session.dismiss()}>
              {words[failed]}
            </Notice>
          )}
          {state.outside === 'both' && opened !== noted ? (
            <Notice onClose={() => setNoted(opened)}>{words.both}</Notice>
          ) : null}
          {isLinked && opened !== noted ? (
            <Notice onClose={() => setNoted(opened)}>{words.fromLink}</Notice>
          ) : null}
          {isToldFile(name) && inFile && opened !== noted ? (
            <Notice onClose={() => setNoted(opened)}>{words.told}</Notice>
          ) : null}
          {opened === noted ||
          (opened.markdown?.blocks.length ?? 0) === 0 ||
          formOf(title) !== 'md' ? null : (
            <Notice onClose={() => setNoted(opened)}>{words.markdown}</Notice>
          )}
          {atList && shelf !== undefined ? (
            <DrawingList
              entries={entries}
              words={words}
              session={session}
              shelf={shelf}
              ofFolder={ofFolder}
            />
          ) : (
            <DiagramEditor
              className={s['editor']}
              label={title}
              name={title.replace(/\.[a-z]+$/iu, '')}
              file={formOf(title) === undefined ? undefined : title}
              author={words.person}
              diagram={opened}
              earlier={state.reviews ? state.before : undefined}
              follows={state.outside !== undefined}
              onChange={(diagram) => session.edit(diagram)}
              onOpen={() => session.open()}
              onSave={() => void session.save()}
              formulas={mathjax}
              iconSets={ICON_SETS}
              {...(openShapes && { defaultOpenShapes: openShapes })}
              onOpenShapesChange={(names) => {
                setOpenShapes(names);
                keep(OPEN_SHAPES, names);
              }}
              {...ofComputer}
              ownShapes={ownShapes}
              onOwnShapesChange={setOwnShapes}
              catalogUrls={catalogUrls}
              onCatalogUrlsChange={(urls) => {
                setCatalogUrls(urls);
                keep(CATALOGS, urls);
              }}
            />
          )}
          {over === 'link' ? <LinkDialog name={name} words={words} session={session} /> : null}
          {question === undefined ? null : (
            <Asking kind={question.kind} words={words} session={session} />
          )}
        </div>
        {over === 'history' ? (
          <HistoryView language={language} name={words.history} session={session} title={title} />
        ) : null}
      </main>
    </UiProvider>
  );
}
