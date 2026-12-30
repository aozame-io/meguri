/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { aws } from '@meguri-dev/aws-icons';
import { Notice, UiProvider, ja, zhHans } from '@najimu/ui/preact';
import type { Pwa } from '@okeru/pwa';
import { mathjax } from 'meguri/math';
import { DiagramEditor, type Diagram } from 'meguri/preact';

import { useEffect, useState } from '#jsx';

import { Asking } from './asking';
import { FileOf, fittingOf } from './checked';
import { documentFolderOf } from './documentFolder';
import { DrawingList } from './drawingList';
import { fileItems } from './fileItems';
import { formOf, isToldFile } from './format';
import { handOn } from './handOn';
import { HeadEnd, HeadStart, type HeadProps } from './head';
import { CATALOGS, keep, keepOpen, kept, OPEN_SHAPES, PLAIN } from './kept';
import { LinkDialog } from './linkDialog';
import { Files, History, Project } from './overLater';
import { platform } from './platform';
import type { Session } from './sessionState';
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
  if (handOn(event)) return;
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

/** The app: the name of the file and what is done with it, above the editor. */
export function App({ language, words, session, shelf, pwa }: AppProps) {
  const [state, setState] = useState(session.state());
  const [explained, setExplained] = useState(false);
  const ofComputer = useCatalogCopies();
  const [catalogUrls, setCatalogUrls] = useState(() => kept(CATALOGS) ?? []);
  const [softColors, setSoftColors] = useState(() => kept(PLAIN)?.includes('on') !== true);
  const [openShapes, setOpenShapes] = useState(() => kept(OPEN_SHAPES));
  const [ownShapes, setOwnShapes] = useOwnShapes();
  /** The file whose note was closed. */
  const [noted, setNoted] = useState<Diagram | undefined>(undefined);
  /** The same for the words of what is missing from a workbook. */
  const [read, setRead] = useState<Diagram['unread']>(undefined);
  const [browser, setBrowser] = useState(pwa.get());
  const { name, opened, edited, question, failed, inFile, atList, entries, current } = state;
  const { over } = state;
  /** What lies over it takes the whole window. */
  const isCovered = over === 'history' || over === 'files' || over === 'project';
  /** It is still as it came with a link. */
  const isLinked = state.fromLink && current === undefined;
  /** Nobody else keeps it. */
  const isOwn = inFile || state.kept === false;
  const isWaiting = edited && isOwn;
  const ofFolder = useFolder(entries, atList && !isCovered);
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

  const head: HeadProps = {
    state,
    session,
    words,
    title,
    pwa,
    browser,
    hasList: shelf !== undefined,
    onExplain: () => setExplained(!explained),
    explained,
  };
  return (
    <UiProvider locale={language} theme="system" tokens={TOKENS} words={WORDS}>
      <main className={s['app']}>
        {/* The drawing stays as it is below the history, with all that can be undone */}
        <div className={s['under']} inert={isCovered}>
          {atList ? (
            <header className={s['head']}>
              <HeadStart {...head} />
              <HeadEnd {...head} />
            </header>
          ) : null}
          {browser.way === 'ios' && explained ? (
            <Notice onClose={() => setExplained(false)}>{words.installByHand}</Notice>
          ) : null}
          {failed === undefined ? null : (
            <Notice tone="danger" alert onClose={() => session.dismiss()}>
              {typeof failed === 'string' ? words[failed] : words.unreadLine(failed.line)}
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
          {opened === noted || opened.markdown?.unread === undefined ? null : (
            <Notice onClose={() => setNoted(opened)}>
              {words.unreadBlocks(opened.markdown.unread.map(({ lineInFile }) => lineInFile))}
            </Notice>
          )}
          {opened !== noted && inFile && formOf(title) === 'csv' && state.isMore ? (
            <Notice onClose={() => setNoted(opened)}>{words.onlyTable}</Notice>
          ) : null}
          {state.unread === undefined || state.unread === read ? null : (
            <Notice onClose={() => setRead(state.unread)}>{words.unread(state.unread)}</Notice>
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
              tableRow={state.row}
              earlier={state.reviews ? state.before : undefined}
              follows={state.outside !== undefined}
              onChange={(diagram) => session.edit(diagram)}
              onOpen={() => session.open()}
              fileItems={fileItems(session, words)}
              documentFolder={documentFolderOf(ofFolder, session, shelf)}
              barStart={<HeadStart {...head} />}
              barEnd={<HeadEnd {...head} />}
              onSave={() => void session.save()}
              formulas={mathjax}
              iconSets={ICON_SETS}
              softColors={softColors}
              onSoftColorsChange={(soft) => {
                setSoftColors(soft);
                keep(PLAIN, soft ? [] : ['on']);
              }}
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
          <History language={language} name={words.history} session={session} title={title} />
        ) : null}
        {over === 'project' && ofFolder.folder !== undefined ? (
          <Project
            language={language}
            title={words.project}
            folder={ofFolder.folder.handle}
            session={session}
          />
        ) : null}
        {over === 'files' ? (
          <Files
            language={language}
            words={words}
            session={session}
            alone={state.alone}
            folder={ofFolder.folder}
          />
        ) : null}
      </main>
    </UiProvider>
  );
}
