/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { aws } from '@meguri-dev/aws-icons';
import { Button, ConfirmDialog, Notice, UiProvider, ja, zhHans } from '@najimu/ui/preact';
import type { Pwa } from '@okeru/okeru';
import { mathjax } from 'meguri/math';
import { DiagramEditor, type Diagram } from 'meguri/preact';

import { useEffect, useState } from '#jsx';

import { formOf } from './format';
import { CATALOGS, keep, kept, OPEN_SHAPES } from './kept';
import { platform } from './platform';
import type { Session } from './session';
import type { Language, Words } from './words';

import s from './app.module.css';

export type AppProps = {
  language: Language;
  words: Words;
  session: Session;
  /** Whether it can be installed, or has a newer version. */
  pwa: Pick<Pwa, 'get' | 'subscribe' | 'install' | 'update'>;
};

/** What the parts of Najimu say themselves, such as the name of a button that closes. */
const WORDS = { ja, 'zh-Hans': zhHans };
const QUESTION = 'question';
const ICON_SETS = [aws];

/** The keys of the file buttons, also while the focus is outside the drawing. */
function onKey(session: Session, event: KeyboardEvent): void {
  // On the drawing the editor has saved already
  if (event.defaultPrevented || event.altKey || !(event.ctrlKey || event.metaKey)) return;
  const key = event.key.toLowerCase();
  if (key === 's') void (event.shiftKey ? session.saveAs() : session.save());
  else if (key === 'o' && !event.shiftKey) session.open();
  else return;
  event.preventDefault();
}

/** The app: the name of the file and what is done with it, above the editor. */
export function App({ language, words, session, pwa }: AppProps) {
  const [state, setState] = useState(session.state());
  const [explained, setExplained] = useState(false);
  const [catalogUrls, setCatalogUrls] = useState(() => kept(CATALOGS) ?? []);
  const [openShapes, setOpenShapes] = useState(() => kept(OPEN_SHAPES));
  /** The file whose note was closed. */
  const [noted, setNoted] = useState<Diagram | undefined>(undefined);
  const [browser, setBrowser] = useState(pwa.get());
  const { name, opened, edited, question, failed } = state;
  const { way, ready } = browser;
  const title = name ?? words.untitled;

  useEffect(() => {
    document.title = `${edited ? '• ' : ''}${title} – ${words.app}`;
  }, [edited, title, words]);
  useEffect(() => {
    session.watch(setState);
    const keys = (event: KeyboardEvent): void => onKey(session, event);
    const leave = (event: BeforeUnloadEvent): void => {
      if (session.state().edited) event.preventDefault();
    };
    addEventListener('keydown', keys);
    addEventListener('beforeunload', leave);
    platform().launchQueue?.setConsumer(({ files = [] }) => {
      const [first] = files;
      if (first !== undefined) session.launch(first);
    });
    return () => {
      removeEventListener('keydown', keys);
      removeEventListener('beforeunload', leave);
    };
  }, [session]);
  useEffect(() => pwa.subscribe(setBrowser), [pwa]);
  useEffect(() => {
    const dialog = document.querySelector<HTMLDialogElement>(`#${QUESTION}`);
    if (question === undefined || dialog === null) return undefined;
    const closed = (): void => session.answer(false);
    dialog.addEventListener('close', closed);
    if (!dialog.open) dialog.showModal();
    return () => dialog.removeEventListener('close', closed);
  }, [session, question]);

  const asked = question === undefined ? undefined : words[question.kind];
  return (
    <UiProvider locale={language} theme="system" words={WORDS}>
      <main className={s['app']}>
        <header className={s['head']}>
          <h1 className={s['name']}>{title}</h1>
          <span className={s['edited']} role="status">
            {edited ? words.edited : ''}
          </span>
          <Button quiet onClick={() => session.create()}>
            {words.create}
          </Button>
          <Button quiet onClick={() => session.open()}>
            {words.open}
          </Button>
          <Button quiet onClick={() => void session.save()}>
            {words.save}
          </Button>
          <Button quiet onClick={() => void session.saveAs()}>
            {words.saveAs}
          </Button>
          {way === 'prompt' ? (
            <Button tone="primary" onClick={() => void pwa.install()}>
              {words.install}
            </Button>
          ) : null}
          {/* Safari on an iPhone or an iPad has no window that a button could open */}
          {way === 'ios' ? (
            <Button quiet aria-expanded={explained} onClick={() => setExplained(!explained)}>
              {words.install}
            </Button>
          ) : null}
          {/* It loads the page anew, without the file. With one open, the next start brings the new version */}
          {ready && name === undefined && !edited ? (
            <Button tone="primary" onClick={() => pwa.update()}>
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
        {opened.markdown === undefined || opened === noted || formOf(title) !== 'md' ? null : (
          <Notice onClose={() => setNoted(opened)}>
            {opened.markdown.blocks.length === 0 ? words.bareMarkdown : words.markdown}
          </Notice>
        )}
        <DiagramEditor
          className={s['editor']}
          label={title}
          name={title.replace(/\.[a-z]+$/iu, '')}
          diagram={opened}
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
          catalogUrls={catalogUrls}
          onCatalogUrlsChange={(urls) => {
            setCatalogUrls(urls);
            keep(CATALOGS, urls);
          }}
        />
        {asked === undefined ? null : (
          <ConfirmDialog
            id={QUESTION}
            title={asked.title}
            description={asked.text}
            confirmLabel={asked.yes}
            cancelLabel={words.cancel}
            onConfirm={() => session.answer(true)}
          />
        )}
      </main>
    </UiProvider>
  );
}
