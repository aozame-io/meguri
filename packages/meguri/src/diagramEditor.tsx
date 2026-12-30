/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  createStage,
  type Diagram,
  newDiagram,
  type MenuAsked,
  type Stage,
} from '@meguri-dev/core';

import { useEffect, useId, useRef, useState } from '#jsx';
import { useLocale } from '#najimu-ui';

import { useActionSearch } from './actionSearch';
import { BarHead } from './barHead';
import { Cover } from './cover';
import { cx } from './cx';
import { DiagramBar } from './diagramBar';
import { isLimitedBy, type DiagramEditorProps } from './diagramEditorProps';
import { OPENED } from './downloads';
import { Drawing } from './drawingMenu';
import { createEchoes } from './echoes';
import type { OnAdded } from './events';
import { FileNotice } from './fileNotice';
import { FilePick } from './filePick';
import { HtmlLeft, type LeftOut } from './htmlPart';
import { makeWay } from './makeWay';
import { show } from './opening';
import { OverCanvas } from './overCanvas';
import { PageTabs } from './pageTabs';
import {
  listsPages,
  PANELS,
  rearranged,
  roomAround,
  shownOf,
  toggled,
  toolsOver,
  type Panels,
} from './panels';
import { ShapesPanel } from './shapesPanel';
import { SidePanelsLater } from './sidePanelsLater';
import { Spoken } from './spoken';
import { stageWords } from './stageWords';
import { useTemplateWindow } from './templateWindow';
import { TimePanel } from './timePanel';
import { useBare } from './useBare';
import { useCatalogs } from './useCatalogs';
import { useComments } from './useComments';
import { useDetails } from './useDetails';
import { useDocumentView } from './useDocumentView';
import { useEarlier } from './useEarlier';
import { useFiles, type Said } from './useFiles';
import { useForms } from './useForms';
import { useLoaded } from './useLoaded';
import { useOwn } from './useOwn';
import { roomClasses, useRoom } from './useRoom';
import { wordsOf } from './words';

import '@meguri-dev/core/stage.css';
import s from './diagram.module.css';

/**
 * Draws diagrams: shapes that are joined by lines, on one page or several. It has a form of its own for files, and opens
 * and saves the `.drawio` files of diagrams.net; what is in such a file that it does not know stays in it.
 */
export function DiagramEditor(props: DiagramEditorProps) {
  const { label, diagram, defaultDiagram, name = 'diagram', readOnly = false } = props;
  const { className, paper = 'theme', scenario } = props;
  const locale = useLocale(props.locale);
  const words = { ...wordsOf(locale, props.words), offers: { ...props, locale } };
  const helpId = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage | undefined>(undefined);
  const [, setVersion] = useState(0);
  const [begun, setBegun] = useState(diagram ?? defaultDiagram);
  const [panels, setPanels] = useState<Panels>(PANELS);
  // How often it was asked for since it was opened: again puts the focus back into its field
  const [searches, setSearches] = useState(0);
  const [mapped, setMapped] = useState(false);
  const forms = useForms(setPanels, props.workflow === undefined);
  const [asked, setAsked] = useState<MenuAsked | undefined>(undefined);
  // What went wrong with a file, until the next one, or how much of it is made
  const [failed, setFailed] = useState<Said | undefined>(undefined);
  const [own, setOwn] = useOwn(props);
  const [left, setLeft] = useState<LeftOut>([]);
  const commenting = useComments(stage, props, { words, on: panels.comments, setPanels });
  const catalogs = useCatalogs(stage, props);
  // What the editor calls later is what the app passes now
  const latestRef = useRef({
    props,
    words,
    comment: commenting.setDraft,
    details: useDetails(hostRef, setPanels),
    shown: diagram ?? defaultDiagram,
    given: diagram,
    echoes: createEchoes(),
    screens: catalogs.screens,
    told(next: Diagram) {
      this.shown = next;
      this.echoes.told(next);
      this.props.onChange?.(next);
    },
  });
  useEffect(() => {
    latestRef.current.props = props;
    latestRef.current.words = words;
    latestRef.current.screens = catalogs.screens;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return undefined;
    const now = latestRef.current;
    const first = now.shown ?? newDiagram(now.words.pageName(1));
    let before: readonly unknown[] = [];
    const made = createStage(host, {
      diagram: first,
      fixed: now.props.readOnly === true,
      words: () => stageWords(now.words),
      save: () => now.props.onSave && (() => now.props.onSave?.(made.editor.diagram())),
      search: () => setSearches((times) => times + 1),
      ...(now.screens && { screens: (...given) => now.screens?.(...given) }),
      workflow: () => now.props.workflow,
      onDetails: () => now.details((times) => times + 1),
      whole: host.closest('section'),
      onComment: (place) => now.comment(place),
      onMenu: setAsked,
      noPicture: (isTooLarge) => setFailed(isTooLarge ? 'filmTooLarge' : 'noPicture'),
      onHtml: setLeft,
      onChange: (next) => now.told(next),
      onState() {
        const next = [...shownOf(made.editor.state()), made.commands.isLost()];
        if (next.every((value, i) => value === before[i])) return;
        before = next;
        setVersion((version: number) => version + 1);
      },
    });
    now.shown = made.editor.diagram();
    setStage(made);
    const room = roomAround(host);
    if (room.narrow || room.tight) setPanels((shown) => rearranged(shown, room));
    return () => made.destroy();
  }, []);
  useRoom(stage, hostRef, panels, setPanels);
  useEarlier(stage, props.earlier, setPanels);
  const view = useDocumentView(stage, props);
  useEffect(() => {
    stage?.editor.set({ fixed: readOnly, whitePaper: paper === 'white', scenario });
  }, [stage, readOnly, paper, scenario]);
  useEffect(() => {
    const now = latestRef.current;
    // It runs for a new stage too, which has this drawing already
    if (diagram === undefined || stage === undefined || diagram === now.given) return;
    now.given = diagram;
    if (now.echoes.isBack(diagram) || diagram === now.shown) return;
    now.shown = diagram;
    if (now.props.follows !== true) setBegun(diagram);
    show(stage, diagram, now.props.follows);
  }, [stage, diagram]);

  // Another check may find something else in the same drawing
  useEffect(() => stage?.editor.set({}), [stage, props.workflow?.check]);

  const kits = useLoaded(stage, props, () => setFailed('noFormulas'));

  const { files, choose, write, tabulate } = useFiles(
    stage,
    { ...props, name, words },
    {
      input: fileRef,
      setFailed,
      opened(next) {
        latestRef.current.told(next);
        setBegun(next);
        view.show('text');
      },
    },
  );
  const toggle = (which: Parameters<typeof toggled>[1]): void => {
    // Nobody opens them to read that there is none
    if (which === 'comments' && !panels.comments && commenting.isNew()) commenting.write?.();
    else setPanels((before: Panels) => toggled(before, which));
  };
  const added: OnAdded = (by) => makeWay(by, hostRef.current, panels, setPanels);
  const actions = useActionSearch(hostRef, words, readOnly);
  const templates = useTemplateWindow(!isLimitedBy(props));
  const hasPageBar = readOnly || view.isBehind || !listsPages(panels, stage);
  const bare = useBare(stage, hostRef);
  const isWriting = stage?.editor.state().typing !== undefined;
  return (
    <section
      className={cx(s['editor'], ...roomClasses(panels, isWriting), bare, className)}
      aria-label={label}
    >
      <BarHead props={props} isShown={panels.narrow || view.isBehind} />
      {view.isBehind ? null : (
        <DiagramBar
          {...files}
          barStart={props.barStart}
          barEnd={props.barEnd}
          stage={stage}
          words={words}
          locale={locale}
          readOnly={readOnly}
          templateWindow={templates}
          screens={catalogs.screens}
          isLimited={isLimitedBy(props)}
          map={mapped}
          onMap={() => setMapped(!mapped)}
          onSearch={() => setSearches((times) => times + 1)}
          onFind={actions.find}
          commented={props.author !== undefined}
          view={view}
          panels={panels}
          toggle={toggle}
        />
      )}
      <FilePick inputRef={fileRef} accept={OPENED} onFiles={choose} />
      <FileNotice said={failed} words={words} onClose={() => setFailed(undefined)} />
      <HtmlLeft left={left} words={words} onClose={() => setLeft([])} />
      {view.isBehind && stage !== undefined ? (
        <Cover
          {...files}
          stage={stage}
          words={words}
          readOnly={readOnly}
          screens={catalogs.screens}
          view={view}
        />
      ) : null}
      <div className={cx(s['body'], view.isBehind && s['is-behind'])} inert={view.isBehind}>
        {readOnly ? null : (
          <ShapesPanel
            className={s['shapes']}
            isShown={panels.shapes}
            stage={stage}
            words={words}
            steps={props.workflow?.steps}
            kits={kits}
            catalogs={catalogs}
            name={name}
            own={own}
            onOwn={setOwn}
            begun={begun}
            hasPages={!hasPageBar}
            onAdded={added}
            onFailed={setFailed}
          />
        )}
        <Drawing
          hostRef={hostRef}
          helpId={helpId}
          stage={stage}
          words={words}
          readOnly={readOnly}
          asked={asked}
          tools={toolsOver(props, panels)}
          templates={readOnly ? undefined : templates}
          onWrite={write}
          onTable={tabulate}
          actions={actions}
          onForms={forms.show}
          file={props.file}
          onComment={commenting.write}
          onFailed={setFailed}
        />
        <OverCanvas
          stage={stage}
          hostRef={hostRef}
          words={words}
          searches={searches}
          mapped={mapped}
          onSearchClose={() => setSearches(0)}
        />
        {stage === undefined ? null : (
          <SidePanelsLater
            props={props}
            stage={stage}
            words={words}
            locale={locale}
            panels={panels}
            screens={catalogs.screens}
            catalogs={catalogs.all}
            commenting={commenting}
            onDownload={files.save}
            onText={() => toggle('text')}
            forms={forms}
          />
        )}
      </div>
      <TimePanel stage={stage} words={words} />
      {stage === undefined || !hasPageBar || view.isRead ? null : (
        <PageTabs stage={stage} words={words} readOnly={readOnly} />
      )}
      <Spoken id={helpId} stage={stage} words={words} />
    </section>
  );
}
