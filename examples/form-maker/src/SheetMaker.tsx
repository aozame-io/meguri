/** The page where the sheet for the printer is made: the cells are put where they are to stand on the paper. */
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ExpandIcon,
  FilePlusIcon,
  LayoutIcon,
  PlusIcon,
  TrashIcon,
  TypeIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '@najimu/icons/react';
import { FormField, IconButton, MenuItem, MenuSeparator, Select } from '@najimu/ui/react';
import {
  DiagramCanvas,
  formOf,
  StepButton,
  useCanvas,
  workflowOf,
  type Canvas,
  type Diagram,
  type WorkflowRules,
} from 'meguri/react';
import { useMemo, type ReactNode } from 'react';

import { ChosenBar, More, Undoing } from './bars';
import { Cell } from './Cell';
import { CellSettings } from './CellSettings';
import { cellsOf, DAY, partOf, sheetFor, sheetsOf, SIZES, sizeOf, TEXT } from './sheet';
import { CANVAS_WORDS, say } from './words';

type Props = {
  form: Diagram;
  title: string;
  diagram: Diagram;
  onChange: (diagram: Diagram) => void;
  children: ReactNode;
};
type Paper = { canvas: Canvas; diagram: Diagram };
/** Which sheet is shown, and how large. */
function Corner({ canvas: { stage, fit }, diagram: { pages } }: Paper) {
  const at = stage?.editor.place() ?? 0;
  const show = (to: number): void => {
    stage?.editor.showPage(pages[to]?.id ?? '');
    fit();
  };
  return (
    <div className="corner">
      {pages.length > 1 && (
        <>
          <IconButton
            icon={<ChevronLeftIcon />}
            label={say('Sheet before', '前の用紙')}
            disabled={at === 0}
            onClick={() => show(at - 1)}
          />
          {say(`${at + 1} of ${pages.length}`, `${at + 1} / ${pages.length} 枚目`)}
          <IconButton
            icon={<ChevronRightIcon />}
            label={say('Next sheet', '次の用紙')}
            disabled={at >= pages.length - 1}
            onClick={() => show(at + 1)}
          />
        </>
      )}
      <IconButton
        icon={<ZoomOutIcon />}
        label={say('Smaller', '小さく見る')}
        onClick={() => stage?.commands.zoomBy(-1)}
      />
      <IconButton
        icon={<ZoomInIcon />}
        label={say('Larger', '大きく見る')}
        onClick={() => stage?.commands.zoomBy(1)}
      />
      <IconButton icon={<ExpandIcon />} label={say('See all', '全体を見る')} onClick={fit} />
    </div>
  );
}

function Bar({
  canvas,
  diagram,
  onBegin,
  children,
}: Paper & { onBegin: () => void; children: ReactNode }) {
  const { stage, fit } = canvas;
  const { pages } = diagram;
  return (
    <div className="bar">
      {children}
      <div className="tools">
        <Undoing canvas={canvas} />
        <More label={say('With the paper', '用紙の操作')}>
          <MenuItem
            title={say('Add a sheet', '用紙を足す')}
            icon={<FilePlusIcon />}
            onClick={() => {
              const [more] = sheetsOf([[]], sizeOf(diagram), []).pages;
              if (stage === undefined || more === undefined) return;
              stage.editor.editAll((all) => ({ ...all, pages: [...all.pages, more] }));
              stage.editor.showPage(more.id);
              fit();
            }}
          />
          <MenuItem
            title={say('Lay it out again', '自動で並べ直す')}
            icon={<LayoutIcon />}
            onClick={onBegin}
          />
          <MenuSeparator />
          <MenuItem
            title={say('Take this sheet away', 'この用紙を消す')}
            tone="danger"
            icon={<TrashIcon />}
            disabled={pages.length < 2}
            onClick={() => {
              stage?.editor.removePage(pages[stage.editor.place()]?.id ?? '');
              fit();
            }}
          />
        </More>
      </div>
    </div>
  );
}

export function SheetMaker({ form, title, diagram, onChange, children }: Props) {
  const canvas = useCanvas();
  const parts = formOf(form).fields;
  const kinds = useMemo(() => cellsOf(form), [form]);
  const workflow = useMemo(
    (): WorkflowRules => ({ steps: [TEXT, DAY, ...kinds], joins: () => false }),
    [kinds],
  );
  const placed = new Set(
    diagram.pages.flatMap((_, i) => workflowOf(diagram, i).steps.map(({ kind }) => kind)),
  );
  const left = kinds.filter(({ name }) => !placed.has(name));
  const { chosen, stage, fit } = canvas;
  const begin = (size = sizeOf(diagram)): void => {
    stage?.editor.editAll(() => sheetFor(form, title, size));
    stage?.editor.showPage(stage.editor.diagram().pages[0]?.id ?? '');
    fit();
  };
  return (
    <>
      <Bar canvas={canvas} diagram={diagram} onBegin={() => begin()}>
        {children}
      </Bar>
      <div className="maker">
        <div className="parts">
          <div className="group">
            {[TEXT, DAY].map((kind) => (
              <StepButton key={kind.name} canvas={canvas} kind={kind.name} className="new">
                {kind === TEXT ? <TypeIcon /> : <CalendarIcon />}
                {kind.title}
              </StepButton>
            ))}
          </div>
          <div className="group" role="group" aria-label={say('Not on paper yet', '紙に無い項目')}>
            <span className="group-title">
              {left.length === 0
                ? say('All parts are on paper', '項目は全部、紙にあります')
                : say('Not on paper yet', '紙に無い項目')}
            </span>
            {left.map(({ name, title: words }) => (
              <StepButton key={name} canvas={canvas} kind={name} className="new">
                <PlusIcon />
                {words}
              </StepButton>
            ))}
          </div>
        </div>
        <div className="drawing">
          <DiagramCanvas
            label={say('The sheet', '用紙')}
            words={CANVAS_WORDS}
            canvas={canvas}
            diagram={diagram}
            onChange={onChange}
            workflow={workflow}
            paper="white"
            content={(cell) => <Cell cell={cell} parts={parts} />}
          />
          <Corner canvas={canvas} diagram={diagram} />
        </div>
        <div className="side">
          {chosen !== undefined && 'kind' in chosen ? (
            <>
              <ChosenBar
                canvas={canvas}
                title={
                  chosen.kind === 'words'
                    ? TEXT.title
                    : chosen.kind === 'day'
                      ? DAY.title
                      : say('An answer', '答えの枠')
                }
              />
              <CellSettings
                key={chosen.id}
                canvas={canvas}
                cell={chosen}
                part={parts.find(({ id }) => id === partOf(chosen))}
              />
            </>
          ) : (
            <>
              <h2>{say('Paper', '用紙')}</h2>
              <FormField
                label={say('Size', '大きさ')}
                hint={say('Another size lays it out again.', '変えると、自動で並べ直します。')}
              >
                {(control) => (
                  <Select
                    {...control}
                    value={sizeOf(diagram).id}
                    onChange={(event) =>
                      begin(SIZES.find(({ id }) => id === event.currentTarget.value))
                    }
                  >
                    {SIZES.map((size) => (
                      <option key={size.id} value={size.id}>
                        {size.title}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
              <p className="soft">
                {say(
                  'Drag a cell to move it, and its corners to change its size. It is printed from “Read”.',
                  '枠はドラッグで動かし、角を引いて大きさを変えます。印刷は「閲覧」から行います。',
                )}
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
