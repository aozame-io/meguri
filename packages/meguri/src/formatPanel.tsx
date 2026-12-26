/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Catalog, Commands, Look, Shape } from '@meguri-dev/core';
import {
  canPaint,
  canRound,
  CELL,
  DASHES,
  dashName,
  fromCatalog,
  lookSeen,
  SKETCH_FILLS,
  withTableLook,
} from '@meguri-dev/core/internal';

import { Choice, Muted } from '#najimu-ui';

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
import { DataProblems } from './dataTablePart';
import { DeedPart } from './deedPart';
import type { Wanted } from './downloads';
import { EdgeRows } from './edgeRows';
import { EffectsPart } from './effectsPart';
import { EnterPart } from './enterPart';
import { ExportPart } from './exportPart';
import { ChooseRow, ColorRow, NumberRow } from './fields';
import { PagePart, PlacePart, type PanelProps, type SomeProps } from './formatParts';
import { FormPart } from './formPart';
import { ToldPart } from './fromText';
import { GuidesPart } from './guidesPart';
import { KindPart } from './kindPart';
import { LayerRow, LayersPart } from './layersPart';
import { LayoutPart } from './layoutPart';
import { LinePart } from './linePart';
import { OnLinePart } from './lineTextPart';
import { MotionPart } from './motionPart';
import { PaintsPart } from './paintsPart';
import { PassagePart } from './passagePart';
import { FilmPart, PicturePart } from './picturePart';
import { RulesPart } from './rulesPart';
import { ScalePart } from './scalePart';
import { ScreenPart, type ScreenChoice } from './screenPart';
import { SeveralPart } from './severalPart';
import { SheetPart } from './sheetPart';
import { SlidePart } from './slidePart';
import { StackPart } from './stackPart';
import { StyledPart, StylesPart } from './stylesPart';
import { TablePart } from './tablePart';
import { TagRows, TagsPart } from './tagsPart';
import { TextPart } from './textPart';
import { WayPart } from './wayPart';

import s from './panel.module.css';

function LookPart({
  editor,
  words,
  ids,
  look,
  shape,
  byRule,
}: SomeProps & { look: Look; shape: Shape | undefined; byRule: boolean }) {
  const set = (change: Partial<Look>, group?: string): void => {
    editor.edit((page) => withTableLook(page, ids, change), group === undefined ? {} : { group });
  };
  return (
    <section className={s['part']} aria-label={words.look}>
      <h3 className={s['title']}>{words.look}</h3>
      {byRule ? <Muted>{words.byRule}</Muted> : null}
      {shape === undefined ? null : (
        <ColorRow
          words={words}
          label={words.fill}
          value={look.fill}
          standard="#ffffff"
          onChange={(fill) => set({ fill, gradient: undefined }, 'fill')}
        />
      )}
      <ColorRow
        words={words}
        label={words.stroke}
        value={look.stroke}
        standard="#000000"
        onChange={(stroke) => set({ stroke }, 'stroke')}
      />
      <NumberRow
        label={words.strokeWidth}
        value={look.strokeWidth}
        min={0}
        max={100}
        step={0.5}
        onChange={(strokeWidth) => set({ strokeWidth }, 'width')}
      />
      <ChooseRow
        label={words.dash}
        value={dashName(look.dash)}
        options={[
          ['solid', words.dashes.solid],
          ['dashed', words.dashes.dashed],
          ['dotted', words.dashes.dotted],
        ]}
        onChange={(name) => set({ dash: DASHES[name] ?? [] })}
      />
      <NumberRow
        label={words.opacity}
        value={look.opacity * 100}
        min={0}
        max={100}
        step={5}
        unit="%"
        onChange={(percent) => set({ opacity: percent / 100 }, 'opacity')}
      />
      <div className={s['checks']}>
        {shape === undefined || canRound(shape.shape) ? (
          <Choice
            type="checkbox"
            checked={look.rounded}
            onChange={(rounded: boolean) => set({ rounded })}
          >
            {words.rounded}
          </Choice>
        ) : null}
        {shape === undefined ? null : (
          <Choice
            type="checkbox"
            checked={look.shadow}
            onChange={(shadow: boolean) => set({ shadow })}
          >
            {words.shadow}
          </Choice>
        )}
        <Choice
          type="checkbox"
          checked={look.sketch !== undefined}
          onChange={(on: boolean) => set({ sketch: on ? { fill: 'hachure' } : undefined })}
        >
          {words.sketch}
        </Choice>
      </div>
      {shape === undefined ? null : (
        <EdgeRows editor={editor} words={words} ids={ids} look={look} shape={shape} />
      )}
      {shape === undefined || look.sketch === undefined ? null : (
        <ChooseRow
          label={words.sketchFill}
          value={look.sketch.fill}
          options={SKETCH_FILLS.map((fill) => [fill, words.sketchFills[fill]])}
          onChange={(to) => {
            const fill = SKETCH_FILLS.find((one) => one === to) ?? 'hachure';
            set({ sketch: { ...look.sketch, fill } });
          }}
        />
      )}
    </section>
  );
}

export type FormatPanelProps = PanelProps & {
  commands: Commands;
  math: boolean;
  screens: readonly ScreenChoice[] | undefined;
  catalogs: readonly Catalog[];
  onDownload: (...wanted: Wanted) => Promise<void>;
  /** Opens the text beside the drawing. */
  onText: () => void;
};
/** How the chosen things look and where they are; with nothing chosen, the page. */
export function FormatPanel({
  editor,
  commands,
  words,
  math,
  screens,
  catalogs,
  onDownload,
  onText,
}: FormatPanelProps) {
  const chosen = editor.chosen();
  const shape = chosen.find((thing) => thing.kind === 'shape');
  const line = chosen.find((thing) => thing.kind === 'line');
  const first = shape ?? line;
  if (first === undefined)
    return (
      <>
        <SlidePart editor={editor} commands={commands} words={words} />
        <DataProblems editor={editor} commands={commands} words={words} />
        <PagePart editor={editor} words={words} math={math} />
        <SheetPart editor={editor} words={words} />
        <GuidesPart editor={editor} commands={commands} words={words} />
        <StylesPart commands={commands} words={words} />
        <RulesPart editor={editor} commands={commands} words={words} />
        <LayoutPart commands={commands} words={words} />
        <LayersPart editor={editor} words={words} />
        <TagsPart commands={commands} words={words} />
      </>
    );
  const ids = editor.selection();
  const some = { editor, words, ids };
  const look = shape === undefined ? first.look : lookSeen(editor.page(), shape);
  const { placed, lines } = editor.scene();
  const isRuled = (placed.get(first.id) ?? lines.get(first.id))?.ruled !== undefined;
  const isCell = shape?.shape === CELL;
  const single = chosen.length === 1 && !isCell ? shape : undefined;
  const given = single === undefined ? undefined : fromCatalog(single);
  // Without an address it is a screen of the app, unless the app has a catalog for those
  const isScreen = given === undefined || given.catalog === '';
  const isChosenAbove = isScreen && screens !== undefined;
  const hasPart = !isScreen || catalogs.some(({ address }) => address === '');
  const isText = shape?.placed !== undefined && lines.has(shape.parent ?? '');
  return (
    <>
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
      <KindPart commands={commands} words={words} />
      <TablePart editor={editor} commands={commands} words={words} />
      <ToldPart commands={commands} words={words} onText={onText} />
      <ComponentPart commands={commands} words={words} />
      <AskPart commands={commands} words={words} />
      <ChartPart key={`chart ${ids.join(' ')}`} commands={commands} words={words} />
      <ArrangePart commands={commands} words={words} />
      {chosen.length < 2 ? null : (
        <SeveralPart key={`several ${ids.join(' ')}`} commands={commands} words={words} />
      )}
      <ScalePart commands={commands} words={words} />
      {single === undefined ? null : isText ? (
        <OnLinePart {...some} shape={single} />
      ) : (
        <PlacePart {...some} shape={single} />
      )}
      {shape === undefined ? null : <DeedPart {...some} commands={commands} shape={shape} />}
      <CombinePart key={ids.join(' ')} commands={commands} words={words} />
      <LayoutPart commands={commands} words={words} />
      {shape === undefined || isCell ? null : <StackPart {...some} shape={shape} />}
      {shape === undefined ? null : <ColumnsPart {...some} shape={shape} />}
      {shape === undefined ? null : <AnchorPart {...some} shape={shape} />}
      <LayerRow {...some} />
      {shape === undefined ? null : <BpmnPart {...some} shape={shape} />}
      <StyledPart editor={editor} commands={commands} words={words} />
      <ColorsPart commands={commands} words={words} />
      <LookPart {...some} look={look} shape={shape} byRule={isRuled} />
      {line === undefined ? null : <LinePart {...some} line={line} />}
      {shape === undefined ? null : <FilmPart commands={commands} words={words} shape={shape} />}
      {shape === undefined ? null : <PicturePart {...some} commands={commands} shape={shape} />}
      <TextPart {...some} look={first.textLook} shape={shape} />
      {shape === undefined || look.sketch !== undefined || !canPaint(shape) ? null : (
        <>
          <BorderPart {...some} look={look} shape={shape} />
          <PaintsPart {...some} commands={commands} look={look} />
        </>
      )}
      {shape === undefined || isCell || isText ? null : <FormPart {...some} shape={shape} />}
      {shape === undefined ? null : <EffectsPart {...some} look={look} shape={shape} />}
      <WayPart key={`way ${ids.join(' ')}`} editor={editor} commands={commands} words={words} />
      {line === undefined ? null : <PassagePart {...some} commands={commands} line={line} />}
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
      {shape === undefined || isCell || isText ? null : (
        <MotionPart editor={editor} commands={commands} words={words} shape={shape} />
      )}
      <TagRows editor={editor} commands={commands} words={words} chosen={chosen} />
      {chosen.length === 1 ? <AboutPart {...some} commands={commands} thing={first} /> : null}
    </>
  );
}
