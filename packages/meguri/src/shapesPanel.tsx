/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Diagram, Kit, OwnShape, Stage, StepKind } from '@meguri-dev/core';

import { AppsIcon, LayersIcon, PlayIcon } from '#icons';
import { useEffect, useId, useRef, useState, type ReactNode } from '#jsx';
import { TabPanel, Tabs } from '#najimu-ui';

import { CatalogList } from './catalogList';
import { ComponentList } from './componentList';
import { cx } from './cx';
import type { Failure } from './downloads';
import { holdList } from './dragIn';
import type { OnAdded } from './events';
import { KitList } from './kitList';
import { Outline } from './outline';
import { OwnShapes } from './ownShapes';
import { Palette } from './palette';
import { SlideList } from './slideList';
import { StepList } from './stepList';
import type { Catalogs } from './useCatalogs';
import type { DiagramWords } from './words';

import s from './outline.module.css';

export type ShapesPanelProps = {
  className: string | undefined;
  /** Closed, it is only hidden: opened again, it is as it was left. */
  isShown: boolean;
  stage: Stage | undefined;
  words: DiagramWords;
  /** The steps of the app, when only they can be put on the page. */
  steps: readonly StepKind[] | undefined;
  /** The drawing as it was opened. One looks for shapes first when there is nothing in it, and else for what is there. */
  begun: Diagram | undefined;
  /** The list of the pages, where it is not below the drawing. */
  pages: ReactNode;
  /** Components and styles of other drawings, from the app. */
  kits: readonly Kit[];
  catalogs: Catalogs;
  /** The name of the library that is downloaded. */
  name: string;
  own: readonly OwnShape[];
  onOwn: (shapes: readonly OwnShape[]) => void;
  /** Something was put on the page. */
  onAdded: OnAdded;
  /** A chosen file is not what it has to be; nothing when another one is tried. */
  onFailed: (what: Failure | undefined) => void;
};

const hasThings = (drawing: Diagram | undefined): boolean =>
  drawing?.pages.some(({ things }) => things.some(({ kind }) => kind !== 'layer')) === true;

const titleOf = (icon: ReactNode, name: string): ReactNode => (
  <>
    {icon}
    <span>{name}</span>
  </>
);

/** What can be put on the page: the shapes of the editor, pictures, and the reader's own. And what is there already. */
export function ShapesPanel(props: ShapesPanelProps) {
  const { className, isShown, stage, words, steps, kits, catalogs, name, own } = props;
  const { onOwn, onAdded, onFailed } = props;
  const first = steps === undefined && hasThings(props.begun) ? 'contents' : 'shapes';
  const [chosen, setChosen] = useState<'slides' | 'shapes' | 'contents'>(first);
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  const scrolledRef = useRef(0);
  useEffect(() => (ref.current === null ? undefined : holdList(ref.current)), []);
  useEffect(() => {
    const panel = ref.current;
    const scrolled = (): void => {
      if (panel?.hidden === false) scrolledRef.current = panel.scrollTop;
    };
    panel?.addEventListener('scroll', scrolled);
    return () => panel?.removeEventListener('scroll', scrolled);
  }, []);
  useEffect(() => {
    // Not every browser keeps that of what is hidden
    if (ref.current !== null && isShown) ref.current.scrollTop = scrolledRef.current;
  }, [isShown]);
  useEffect(() => setChosen(first), [first, props.begun]);
  const title = steps === undefined ? words.shapes : words.steps;
  const hasSlides = stage?.commands.hasSlides() === true;
  // Slides are what one begins with, as soon as there are any
  useEffect(() => {
    if (!hasSlides) return;
    setChosen('slides');
    // The panel is wider by now, and the drawing has less room
    if (ref.current?.hidden === false) stage.commands.fit();
  }, [stage, hasSlides]);
  const tab = chosen === 'slides' && !hasSlides ? 'shapes' : chosen;
  return (
    <aside ref={ref} hidden={!isShown} className={cx(className, s['panel'])} aria-label={title}>
      <Tabs
        id={id}
        className={s['tabs']}
        label={words.leftPanel}
        items={[
          ...(hasSlides
            ? [{ id: 'slides' as const, title: titleOf(<PlayIcon />, words.slides) }]
            : []),
          { id: 'contents', title: titleOf(<LayersIcon />, words.layers) },
          { id: 'shapes', title: titleOf(<AppsIcon />, title) },
        ]}
        selected={tab}
        onSelect={setChosen}
      />
      <TabPanel tabs={id} selected={tab}>
        {tab === 'shapes' ? <p className={s['by-finger']}>{words.holdToDrag}</p> : null}
        {tab === 'slides' && stage !== undefined ? <SlideList stage={stage} words={words} /> : null}
        {tab === 'contents' && stage !== undefined ? (
          <>
            {props.pages}
            <Outline stage={stage} words={words} />
          </>
        ) : null}
        {tab === 'shapes' && steps !== undefined && stage !== undefined ? (
          <StepList steps={steps} stage={stage} words={words} onAdded={onAdded} />
        ) : null}
        {steps === undefined ? (
          // As for the whole panel: what is open in it stays so while another tab is shown
          <div hidden={tab !== 'shapes'}>
            <Palette
              stage={() => stage}
              words={words}
              onAdded={onAdded}
              onPictures={(files) => {
                onFailed(undefined);
                stage?.addPictures(files);
                onAdded();
              }}
            />
            {stage === undefined ? null : (
              <ComponentList stage={stage} words={words} onAdded={onAdded} />
            )}
            {stage === undefined ? null : (
              <KitList
                stage={stage}
                words={words}
                offered={kits}
                onAdded={onAdded}
                onFailed={onFailed}
              />
            )}
            {stage === undefined ? null : (
              <CatalogList stage={stage} words={words} catalogs={catalogs} onAdded={onAdded} />
            )}
            <OwnShapes
              shapes={own}
              onChange={onOwn}
              stage={() => stage}
              words={words}
              name={name}
              onAdded={onAdded}
              onFailed={() => onFailed('notOpened')}
            />
          </div>
        ) : null}
      </TabPanel>
    </aside>
  );
}
