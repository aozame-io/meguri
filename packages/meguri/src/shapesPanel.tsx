/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Kit, OwnShape, Stage, StepKind } from '@meguri-dev/core';

import { useId, useState } from '#jsx';
import { TabPanel, Tabs } from '#najimu-ui';

import { CatalogList } from './catalogList';
import { ComponentList } from './componentList';
import { cx } from './cx';
import type { Failure } from './downloads';
import type { OnAdded } from './events';
import { KitList } from './kitList';
import { Outline } from './outline';
import { OwnShapes } from './ownShapes';
import { Palette } from './palette';
import { StepList } from './stepList';
import type { Catalogs } from './useCatalogs';
import type { DiagramWords } from './words';

import s from './outline.module.css';

export type ShapesPanelProps = {
  className: string | undefined;
  stage: Stage | undefined;
  words: DiagramWords;
  /** The steps of the app, when only they can be put on the page. */
  steps: readonly StepKind[] | undefined;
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

/** What can be put on the page: the shapes of the editor, pictures, and the reader's own. And what is there already. */
export function ShapesPanel(props: ShapesPanelProps) {
  const { className, stage, words, steps, kits, catalogs, name, own } = props;
  const { onOwn, onAdded, onFailed } = props;
  const [tab, setTab] = useState<'shapes' | 'contents'>('shapes');
  const id = useId();
  const title = steps === undefined ? words.shapes : words.steps;
  return (
    <aside className={cx(className, tab === 'contents' && s['is-wide'])} aria-label={title}>
      <Tabs
        id={id}
        className={s['tabs']}
        label={words.leftPanel}
        items={[
          { id: 'shapes', title },
          { id: 'contents', title: words.contents },
        ]}
        selected={tab}
        onSelect={setTab}
      />
      <TabPanel tabs={id} selected={tab}>
        {tab === 'contents' && stage !== undefined ? <Outline stage={stage} words={words} /> : null}
        {tab === 'shapes' && steps !== undefined && stage !== undefined ? (
          <StepList steps={steps} stage={stage} words={words} onAdded={onAdded} />
        ) : null}
        {tab === 'shapes' && steps === undefined ? (
          <>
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
          </>
        ) : null}
      </TabPanel>
    </aside>
  );
}
