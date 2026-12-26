/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { useState } from '#jsx';
import { Button, Dialog, DialogActions, Muted } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import type { Pictured } from './pictureWindow';
import { pageForPrint, type PrintLook } from './printing';
import { lay, PAPERS, svgSize, type Paper, type PaperLook } from './sheets';
import type { DiagramWords } from './words';

import s from './picture.module.css';

type PrintWindowProps = {
  id: string;
  /** Nothing before it was opened for the first time. */
  of: Pictured | undefined;
  words: DiagramWords;
  onPrint: (look: PrintLook) => void;
};

/** Each sheet holds the whole drawing and shows its part: more of them would only stop the browser. */
const MOST_SHEETS = 200;
const OWN = 'own';
const isPaper = (name: string): name is Paper => name in PAPERS;

/** The sheets put together without their margins, with a line where one ends. */
function sheetsPicture(svg: string, look: PaperLook): string {
  const { columns, rows, wide, high, scale, left, top } = lay(svgSize(svg), look);
  const [width, height] = [columns * wide, rows * high];
  const cuts = [
    ...Array.from(
      { length: columns - 1 },
      (_, i) => `M${String((i + 1) * wide)} 0V${String(height)}`,
    ),
    ...Array.from({ length: rows - 1 }, (_, i) => `M0 ${String((i + 1) * high)}H${String(width)}`),
  ].join('');
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}">`,
    `<rect width="100%" height="100%" fill="#fff"/>`,
    `<g transform="translate(${String(left)} ${String(top)}) scale(${String(scale)})">${svg}</g>`,
    `<path d="${cuts}" stroke="#d33" stroke-width="${String(Math.max(width, height) / 300)}" stroke-dasharray="${String(Math.max(width, height) / 60)}"/>`,
    '</svg>',
  ].join('');
}

type FormProps = Omit<PrintWindowProps, 'of'> & { of: Pictured };
function PrintForm({ id, of, words, onPrint }: FormProps) {
  const [paper, setPaper] = useState<Paper | undefined>(undefined);
  const [turned, setTurned] = useState<PaperLook['turned']>('auto');
  const [fit, setFit] = useState<PaperLook['fit']>('one');
  const [across, setAcross] = useState(2);
  const [percent, setPercent] = useState(100);
  const [margin, setMargin] = useState(10);
  const [alone, setAlone] = useState(false);
  const { diagram, page, formulas } = of;
  const look = paper === undefined ? undefined : { paper, turned, fit, across, percent, margin };
  const pages = alone ? [page] : diagram.pages.map((_, i) => i);
  const drawn = new Map(
    [page, ...pages].map((i) => [i, pageForPrint(diagram, i, look !== undefined, formulas)]),
  );
  const sheets = pages
    .map((i) => {
      if (look === undefined) return 1;
      const { columns, rows } = lay(svgSize(drawn.get(i) ?? ''), look);
      return columns * rows;
    })
    .reduce((sum, count) => sum + count, 0);
  const isTooMany = sheets > MOST_SHEETS;
  const shown = drawn.get(page) ?? '';
  const preview = look === undefined ? shown : sheetsPicture(shown, look);
  return (
    <>
      <div className={s['window']}>
        <figure className={s['preview']} data-paper="desk">
          <img src={`data:image/svg+xml,${encodeURIComponent(preview)}`} alt={words.preview} />
        </figure>
        <div className={s['rows']}>
          <ChooseRow
            label={words.paper}
            value={paper ?? OWN}
            options={[
              [OWN, words.ownPaper],
              ...Object.keys(PAPERS).map((name) => [name, name] as const),
            ]}
            onChange={(to) => setPaper(isPaper(to) ? to : undefined)}
          />
          {paper === undefined ? null : (
            <>
              <ChooseRow
                label={words.paperTurned}
                value={turned}
                options={[
                  ['auto', words.turnedAuto],
                  ['portrait', words.portrait],
                  ['landscape', words.landscape],
                ]}
                onChange={setTurned}
              />
              <ChooseRow
                label={words.printSize}
                value={fit}
                options={[
                  ['one', words.onOneSheet],
                  ['across', words.acrossSheets],
                  ['percent', words.inPercent],
                ]}
                onChange={setFit}
              />
              {fit === 'across' ? (
                <NumberRow
                  label={words.sheetsAcross}
                  value={across}
                  min={1}
                  max={20}
                  onChange={(to) => setAcross(Math.round(to))}
                />
              ) : null}
              {fit === 'percent' ? (
                <NumberRow
                  label={words.percent}
                  value={percent}
                  min={5}
                  max={1000}
                  unit="%"
                  onChange={setPercent}
                />
              ) : null}
              <NumberRow
                label={words.margin}
                value={margin}
                min={0}
                max={50}
                unit="mm"
                onChange={setMargin}
              />
            </>
          )}
          {diagram.pages.length === 1 ? null : (
            <ChooseRow
              label={words.printPages}
              value={alone ? 'this' : 'all'}
              options={[
                ['all', words.allPages],
                ['this', words.thisPage],
              ]}
              onChange={(to) => setAlone(to === 'this')}
            />
          )}
          <div role="status">
            <Muted>
              {words.sheetCount(sheets)}
              {isTooMany ? ` — ${words.tooManySheets(MOST_SHEETS)}` : ''}
            </Muted>
          </div>
        </div>
      </div>
      <DialogActions>
        <Button closes={id}>{words.cancel}</Button>
        <Button
          tone="primary"
          closes={id}
          disabled={isTooMany}
          onClick={() => onPrint({ page: alone ? page : undefined, paper: look })}
        >
          {words.goPrint}
        </Button>
      </DialogActions>
    </>
  );
}

/** A window that asks for the paper, and shows how the drawing lies on it. */
export function PrintWindow({ of, ...rest }: PrintWindowProps) {
  const { id, words } = rest;
  return (
    <Dialog id={id} title={words.print} wide>
      {of === undefined ? null : <PrintForm {...rest} of={of} />}
    </Dialog>
  );
}
