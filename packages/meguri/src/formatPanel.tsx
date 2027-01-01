/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { type Catalog, type Commands, NO_THING } from '@meguri-dev/core';
import {
  canPaint,
  CELL,
  fromCatalog,
  designsOn,
  isByRule,
  lookSeen,
} from '@meguri-dev/core/internal';

import { AboutPart } from './aboutPart';
import { AnchorPart } from './anchorPart';
import { ArrangePart } from './arrangePart';
import { AskPart } from './askPart';
import { BendPart } from './bendPart';
import { BorderPart } from './borderPart';
import { BpmnPart } from './bpmnPart';
import { CatalogPart } from './catalogPart';
import { ChartPart } from './chartPart';
import { ColorsPart } from './colorsPart';
import { ColumnsPart } from './columnsPart';
import { CombinePart } from './combinePart';
import { ComponentPart } from './componentPart';
import { ContainerPart } from './containerPart';
import { DataProblems, DataTableList } from './dataTablePart';
import { DeedPart } from './deedPart';
import type { Wanted } from './downloads';
import { EffectsPart } from './effectsPart';
import { EnterPart } from './enterPart';
import { ExportPart } from './exportPart';
import { PagePart, PlacePart, type PagePartProps, type PanelProps } from './formatParts';
import { FormPart } from './formPart';
import { ToldPart } from './fromText';
import { GuidesPart } from './guidesPart';
import { KindPart } from './kindPart';
import { later } from './later';
import { LayerRow } from './layersPart';
import { LayoutPart } from './layoutPart';
import { FaintPart } from './legible';
import { LinePart } from './linePart';
import { OnLinePart } from './lineTextPart';
import { LookPart } from './lookPart';
import { LoosePart } from './loosePart';
import { MeaningPart } from './meaningPart';
import { MindPart } from './mindPart';
import { MotionPart } from './motionPart';
import { NewFramePart } from './newFramePart';
import { OpeningPart } from './openingPart';
import { PaintsPart } from './paintsPart';
import { Parts } from './parts';
import { PassagePart } from './passagePart';
import { FilmPart, PicturePart } from './picturePart';
import type { Presented } from './presented';
import { RelationPart } from './relationPart';
import { RepeatPart } from './repeatPart';
import { RulesPart } from './rulesPart';
import { ScalePart } from './scalePart';
import { ScreenPart, type ScreenChoice } from './screenPart';
import { SeveralPart } from './severalPart';
import { SheetPart } from './sheetPart';
import { SketchPart } from './sketchPart';
import { SlidePart } from './slidePart';
import { StackPart } from './stackPart';
import { StrayPart } from './strayPart';
import { StyledPart, StylesPart } from './stylesPart';
import { TablePart } from './tablePart';
import { TagRows, TagsPart } from './tagsPart';
import { TextPart } from './textPart';
import { TiePart } from './tiePart';
import { TiltPart } from './tiltPart';
import type { useForms } from './useForms';
import { WayPart } from './wayPart';
import { WebFontsPart } from './webFontsPart';

const DesignPart = later(() => import('./designPart'));

export type FormatPanelProps = PanelProps & {
  commands: Commands;
  math: boolean;
  onSoft?: PagePartProps['onSoft'];
  screens: readonly ScreenChoice[] | undefined;
  catalogs: readonly Catalog[];
  onDownload: (...wanted: Wanted) => Promise<void>;
  /** Opens the text beside the drawing. */
  onText: () => void;
  /** What is shown to try what the page does. */
  toPresent: () => Presented;
  /** Little room, below the drawing. */
  narrow: boolean;
  forms: ReturnType<typeof useForms>;
};
/** How the chosen things look and where they are; with nothing chosen, the page. */
export function FormatPanel({
  editor,
  commands,
  words,
  math,
  onSoft,
  screens,
  catalogs,
  onDownload,
  onText,
  toPresent,
  narrow,
  forms,
}: FormatPanelProps) {
  const chosen = editor.chosen();
  const designs = designsOn(editor.page()).map((name) => (
    <DesignPart key={name} name={name} editor={editor} commands={commands} words={words} />
  ));
  const shape = chosen.find((thing) => thing.kind === 'shape');
  const line = chosen.find((thing) => thing.kind === 'line');
  const first = shape ?? line;
  if (first === undefined)
    return (
      <Parts words={words} isPage>
        <SketchPart editor={editor} words={words} />
        <NewFramePart editor={editor} commands={commands} words={words} />
        <SlidePart editor={editor} commands={commands} words={words} />
        <DataTableList editor={editor} commands={commands} words={words} />
        <DataProblems editor={editor} commands={commands} words={words} />
        {designs}
        <PagePart editor={editor} commands={commands} words={words} math={math} onSoft={onSoft} />
        <LoosePart editor={editor} commands={commands} words={words} />
        <FaintPart editor={editor} commands={commands} words={words} />
        <WebFontsPart editor={editor} words={words} />
        <SheetPart editor={editor} words={words} />
        <OpeningPart editor={editor} commands={commands} words={words} toPresent={toPresent} />
        <GuidesPart editor={editor} commands={commands} words={words} />
        <StylesPart commands={commands} words={words} isRest={editor.page().slide !== undefined} />
        <StrayPart commands={commands} words={words} />
        <RulesPart editor={editor} commands={commands} words={words} />
        <LayoutPart editor={editor} commands={commands} words={words} />
        <TagsPart commands={commands} words={words} />
      </Parts>
    );
  const ids = editor.selection();
  const some = { editor, words, ids };
  const look = shape === undefined ? first.look : lookSeen(editor.page(), shape);
  const scene = editor.scene();
  const isCell = shape?.shape === CELL;
  const single = chosen.length === 1 && !isCell ? shape : undefined;
  const given = single === undefined ? undefined : fromCatalog(single);
  // Without an address it is a screen of the app, unless the app has a catalog for those
  const isScreen = given === undefined || given.catalog === '';
  const isChosenAbove = isScreen && screens !== undefined;
  const hasPart = !isScreen || catalogs.some(({ address }) => address === '');
  const isText = shape?.placed !== undefined && scene.lines.has(shape.parent ?? NO_THING);
  return (
    <Parts words={words} isPage={false}>
      {/* These work on what is chosen too, or beside it */}
      {editor.state().tool === 'eraser' || editor.state().tool === 'bucket' ? (
        <SketchPart editor={editor} words={words} />
      ) : null}
      <NewFramePart editor={editor} commands={commands} words={words} />
      <MindPart commands={commands} words={words} />
      {single === undefined || screens === undefined || !isScreen ? null : (
        <ScreenPart editor={editor} words={words} shape={single} screens={screens} />
      )}
      {single === undefined || given === undefined || !hasPart ? null : (
        <CatalogPart
          editor={editor}
          words={words}
          shape={single}
          given={given}
          catalogs={catalogs}
          isChosenAbove={isChosenAbove}
        />
      )}
      <EnterPart commands={commands} words={words} />
      {designs}
      <TablePart editor={editor} commands={commands} words={words} />
      <ToldPart commands={commands} words={words} onText={onText} />
      <ComponentPart commands={commands} words={words} />
      <AskPart commands={commands} words={words} />
      <ChartPart
        key={`chart ${ids.join(' ')}`}
        commands={commands}
        words={words}
        hasPage={(page) => editor.diagram().pages.some(({ id }) => id === page)}
        onTable={(page) => editor.showPage(page)}
      />
      <ArrangePart commands={commands} words={words} />
      {chosen.length < 2 ? null : (
        <SeveralPart
          key={`several ${ids.join(' ')}`}
          editor={editor}
          commands={commands}
          words={words}
        />
      )}
      <ScalePart commands={commands} words={words} />
      {single === undefined ? null : isText ? (
        <OnLinePart {...some} shape={single} />
      ) : (
        <PlacePart {...some} commands={commands} narrow={narrow} shape={single} />
      )}
      {line === undefined || commands.relation() === undefined ? null : (
        <RelationPart
          key={`relation ${line.id}`}
          editor={editor}
          commands={commands}
          words={words}
          line={line}
        />
      )}
      <MeaningPart commands={commands} words={words} isRest={chosen.length === 1} />
      <KindPart key={`kind ${ids.join(' ')}`} commands={commands} words={words} forms={forms} />
      {shape === undefined ? null : <DeedPart {...some} commands={commands} shape={shape} />}
      {line === undefined ? null : <PassagePart {...some} commands={commands} line={line} />}
      <CombinePart
        key={`combine ${ids.join(' ')}`}
        editor={editor}
        commands={commands}
        words={words}
      />
      <LayoutPart editor={editor} commands={commands} words={words} />
      {shape === undefined || isCell ? null : (
        <StackPart {...some} commands={commands} shape={shape} />
      )}
      {shape === undefined ? null : <ColumnsPart {...some} shape={shape} />}
      {shape === undefined ? null : <RepeatPart {...some} commands={commands} shape={shape} />}
      {shape === undefined ? null : <TiltPart {...some} shape={shape} />}
      {shape === undefined ? null : <AnchorPart {...some} shape={shape} />}
      {shape === undefined ? null : <TiePart {...some} commands={commands} shape={shape} />}
      <LayerRow {...some} />
      {shape === undefined ? null : <BpmnPart {...some} shape={shape} />}
      <StyledPart editor={editor} commands={commands} words={words} />
      <ColorsPart commands={commands} words={words} />
      <LookPart
        {...some}
        commands={commands}
        look={look}
        shape={shape}
        byRule={isByRule(scene, first)}
      />
      {line === undefined ? null : <LinePart {...some} commands={commands} line={line} />}
      {shape === undefined ? null : <FilmPart commands={commands} words={words} shape={shape} />}
      {shape === undefined ? null : <PicturePart {...some} commands={commands} shape={shape} />}
      <TextPart {...some} commands={commands} look={first.textLook} shape={shape} />
      {shape === undefined || look.sketch !== undefined || !canPaint(shape) ? null : (
        <>
          <BorderPart {...some} commands={commands} look={look} shape={shape} />
          <PaintsPart {...some} commands={commands} look={look} />
        </>
      )}
      {shape === undefined || isCell || isText ? null : <FormPart {...some} shape={shape} />}
      {shape === undefined ? null : <EffectsPart {...some} look={look} shape={shape} />}
      <WayPart key={`way ${ids.join(' ')}`} editor={editor} commands={commands} words={words} />
      {line === undefined ? null : <BendPart {...some} commands={commands} line={line} />}
      {shape === undefined || isCell ? null : (
        <ContainerPart {...some} commands={commands} shape={shape} />
      )}
      {shape === undefined || isCell || isText ? null : (
        <ExportPart
          {...some}
          shape={shape}
          onDownload={() => {
            void onDownload('exports', true);
          }}
        />
      )}
      {isCell || isText ? null : (
        <MotionPart editor={editor} commands={commands} words={words} thing={first} />
      )}
      <TagRows editor={editor} commands={commands} words={words} chosen={chosen} />
      {chosen.length === 1 ? <AboutPart {...some} commands={commands} thing={first} /> : null}
    </Parts>
  );
}
