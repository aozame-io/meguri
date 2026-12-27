/** The page where the sheet for the printer is made: the cells are put where they are to stand on the paper. */
import { Button, Choice, FormField, Select, TextField } from '@najimu/ui/react';
import {
  DiagramCanvas,
  formOf,
  StepButton,
  useCanvas,
  workflowOf,
  type Canvas,
  type Diagram,
  type WorkflowRules,
  type WorkflowStep,
} from 'meguri/react';
import { useMemo, type ReactNode } from 'react';

import { Cell } from './Cell';
import { answersOf } from './form';
import { cellsOf, DAY, partOf, sheetFor, sheetsOf, SIZES, sizeOf, TEXT } from './sheet';
import { CANVAS_WORDS, DELETE, say } from './words';

type PickProps = {
  canvas: Canvas;
  cell: WorkflowStep;
  name: string;
  title: string;
  options: Readonly<Record<string, string>>;
};
function Pick({ canvas, cell, name, title, options }: PickProps) {
  return (
    <FormField label={title}>
      {(control) => (
        <Select
          {...control}
          value={cell.data[name] ?? ''}
          onChange={(event) =>
            canvas.change({ data: { [name]: event.currentTarget.value || undefined } })
          }
        >
          {Object.entries(options).map(([value, words]) => (
            <option key={value} value={value}>
              {words}
            </option>
          ))}
        </Select>
      )}
    </FormField>
  );
}

const LABELS = {
  left: say('On the left', '左'),
  top: say('Above', '上'),
  none: say('None', 'なし'),
};
const FRAMES = {
  box: say('All around', '四角'),
  line: say('Below', '下線'),
  none: say('None', 'なし'),
};
const SIDES = { '': say('Left', '左'), center: say('Middle', '中央'), right: say('Right', '右') };

type SettingsProps = { canvas: Canvas; cell: WorkflowStep; part: WorkflowStep | undefined };
function Settings({ canvas, cell, part }: SettingsProps) {
  const own = { canvas, cell };
  const { kind, text, data } = cell;
  return (
    <>
      <FormField label={kind === 'words' ? say('Words', '文字') : say('Label', '見出し')}>
        {(control) => (
          <TextField
            {...control}
            value={text}
            onChange={(event) => canvas.change({ text: event.currentTarget.value })}
          />
        )}
      </FormField>
      {kind !== 'words' && (
        <Pick
          {...own}
          name="head"
          title={say('Where the label is', '見出しの場所')}
          options={LABELS}
        />
      )}
      <Pick {...own} name="frame" title={say('Lines', '罫線')} options={FRAMES} />
      <Pick {...own} name="align" title={say('Words stand', '文字の寄せ')} options={SIDES} />
      <FormField label={say('Size of the letters', '文字の大きさ')}>
        {(control) => (
          <TextField
            {...control}
            type="number"
            min={7}
            max={72}
            value={data['size'] ?? '14'}
            onChange={(event) => canvas.change({ data: { size: event.currentTarget.value } })}
          />
        )}
      </FormField>
      <Choice
        type="checkbox"
        checked={data['bold'] === 'yes'}
        onChange={(isOn: boolean) => canvas.change({ data: { bold: isOn ? 'yes' : undefined } })}
      >
        {say('Bold', '太字')}
      </Choice>
      {part !== undefined && answersOf(part).length > 0 && (
        <Choice
          type="checkbox"
          checked={data['list'] === 'yes'}
          onChange={(isOn: boolean) => canvas.change({ data: { list: isOn ? 'yes' : undefined } })}
        >
          {say('All choices, with a mark (☑)', '選択肢を全部出して印を付ける（☑）')}
        </Choice>
      )}
      <div className="row">
        <Button onClick={() => canvas.stage?.commands.duplicate()}>{say('Copy', '複製')}</Button>
        <Button onClick={canvas.remove}>{DELETE}</Button>
      </div>
    </>
  );
}

type Props = {
  form: Diagram;
  title: string;
  diagram: Diagram;
  onChange: (diagram: Diagram) => void;
  children: ReactNode;
};
function Bar({
  canvas,
  form,
  title,
  diagram,
  children,
}: Omit<Props, 'onChange'> & { canvas: Canvas }) {
  const { undo, redo, canUndo, canRedo, fit, stage } = canvas;
  const at = stage?.editor.place() ?? 0;
  const { pages } = diagram;
  const show = (to: number): void => {
    const id = stage?.editor.diagram().pages[to]?.id;
    if (id === undefined) return;
    stage?.editor.showPage(id);
    fit();
  };
  const begin = (size = sizeOf(diagram)): void => {
    stage?.editor.editAll(() => sheetFor(form, title, size));
    show(0);
  };
  return (
    <div className="row">
      {children}
      <Button disabled={!canUndo} onClick={undo}>
        {say('Undo', '元に戻す')}
      </Button>
      <Button disabled={!canRedo} onClick={redo}>
        {say('Redo', 'やり直す')}
      </Button>
      <Select
        aria-label={say('Paper', '用紙')}
        value={sizeOf(diagram).id}
        onChange={(event) => begin(SIZES.find(({ id }) => id === event.currentTarget.value))}
      >
        {SIZES.map((size) => (
          <option key={size.id} value={size.id}>
            {size.title}
          </option>
        ))}
      </Select>
      <Button onClick={() => begin()}>{say('Lay it out again', '並べ直す')}</Button>
      <span className="row">
        <Button
          aria-label={say('Sheet before', '前の用紙')}
          disabled={at === 0}
          onClick={() => show(at - 1)}
        >
          ‹
        </Button>
        {say(`Sheet ${at + 1} of ${pages.length}`, `${at + 1} / ${pages.length} 枚目`)}
        <Button
          aria-label={say('Next sheet', '次の用紙')}
          disabled={at >= pages.length - 1}
          onClick={() => show(at + 1)}
        >
          ›
        </Button>
      </span>
      <span className="row">
        <Button
          aria-label={say('Smaller', '小さく見る')}
          onClick={() => stage?.commands.zoomBy(-1)}
        >
          −
        </Button>
        <Button onClick={fit}>{say('See all', '全体')}</Button>
        <Button aria-label={say('Larger', '大きく見る')} onClick={() => stage?.commands.zoomBy(1)}>
          ＋
        </Button>
      </span>
      <Button
        onClick={() => {
          const more = sheetsOf([[]], sizeOf(diagram), []).pages;
          stage?.editor.editAll((all) => ({ ...all, pages: [...all.pages, ...more] }));
          show(pages.length);
        }}
      >
        {say('Add a sheet', '用紙を足す')}
      </Button>
      {pages.length > 1 && (
        <Button
          onClick={() => {
            stage?.editor.removePage(pages[at]?.id ?? '');
            fit();
          }}
        >
          {say('Take this sheet away', 'この用紙を消す')}
        </Button>
      )}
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
  const { chosen } = canvas;
  return (
    <>
      <Bar canvas={canvas} form={form} title={title} diagram={diagram}>
        {children}
      </Bar>
      <div className="maker">
        <div className="parts">
          <div className="group">
            {[TEXT, DAY].map((kind) => (
              <StepButton key={kind.name} canvas={canvas} kind={kind.name} className="new">
                {kind.title}
              </StepButton>
            ))}
          </div>
          <div className="group" role="group" aria-label={say('Not on paper yet', '紙に無い項目')}>
            <span className="soft">
              {left.length === 0
                ? say('All parts are on paper', '項目は全部、紙にあります')
                : say('Not on paper yet', '紙に無い項目')}
            </span>
            {left.map(({ name, title: words }) => (
              <StepButton key={name} canvas={canvas} kind={name} className="new">
                {words}
              </StepButton>
            ))}
          </div>
        </div>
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
        <div className="side">
          {chosen !== undefined && 'kind' in chosen ? (
            <Settings
              key={chosen.id}
              canvas={canvas}
              cell={chosen}
              part={parts.find(({ id }) => id === partOf(chosen))}
            />
          ) : (
            <p className="soft">
              {say(
                'Here the cells keep their place, whatever the screen is. Drag one to move it, and its corners to change its size. Another paper lays them out again, which can be undone. Print it from what was filled in, under “Read”.',
                'ここでは、画面の幅に関係なく、紙の上の決まった場所に置きます。ドラッグで動かし、角を引いて大きさを変えます。用紙を変えると並べ直しますが、元に戻せます。印刷は「閲覧」から、入力した内容で行います。',
              )}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
