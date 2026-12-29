/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { hasFrames } from '@meguri-dev/core/internal';

import { useState } from '#jsx';
import { Button, Dialog, DialogActions, Muted } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import type { Pictured } from './pictureWindow';
import { framesPicture, piecesOf, type PrintLook } from './printing';
import { PAPERS, type Laid, type Paper, type PaperLook } from './sheets';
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
const OF_PAGE = 'page';
const FRAMES = 'frames';
const isPaper = (name: string): name is Paper => name in PAPERS;

/** The sheets put together without their margins, with a line where one ends. */
function sheetsPicture(svg: string, { columns, rows, wide, high, scale, left, top }: Laid): string {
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
  const [paper, setPaper] = useState<Paper | typeof OWN | typeof OF_PAGE | typeof FRAMES>(() =>
    of.diagram.pages.some((one) => one.paper !== undefined) ? OF_PAGE : OWN,
  );
  const [turned, setTurned] = useState<PaperLook['turned']>('auto');
  const [fit, setFit] = useState<PaperLook['fit']>('one');
  const [across, setAcross] = useState(2);
  const [percent, setPercent] = useState(100);
  const [margin, setMargin] = useState(10);
  const [alone, setAlone] = useState(false);
  const { diagram, page } = of;
  const look = isPaper(paper) ? { paper, turned, fit, across, percent, margin } : undefined;
  const asked: PrintLook = {
    paper: look,
    own: paper === OWN,
    ...(paper === FRAMES ? { frames: true } : {}),
  };
  const offersFrames = diagram.pages.some(hasFrames);
  const pages = alone ? [page] : diagram.pages.map((_, i) => i);
  const drawn = new Map([page, ...pages].map((i) => [i, piecesOf(diagram, i, of, asked)]));
  const sheets = pages
    .flatMap((i) => drawn.get(i) ?? [])
    .map(({ laid }) => (laid === undefined ? 1 : laid.columns * laid.rows))
    .reduce((sum, count) => sum + count, 0);
  const isTooMany = sheets > MOST_SHEETS;
  const [{ svg, laid } = { svg: '', laid: undefined }, ...more] = drawn.get(page) ?? [];
  const preview =
    more.length > 0
      ? framesPicture(diagram, page, of)
      : laid === undefined
        ? svg
        : sheetsPicture(svg, laid);
  return (
    <>
      <div className={s['window']}>
        <figure className={s['preview']} data-paper="desk">
          <img src={`data:image/svg+xml,${encodeURIComponent(preview)}`} alt={words.preview} />
        </figure>
        <div className={s['rows']}>
          <ChooseRow
            label={words.paper}
            value={paper}
            options={[
              ...(diagram.pages.some((one) => one.paper !== undefined)
                ? [[OF_PAGE, words.paperOfPage] as const]
                : []),
              [OWN, words.ownPaper],
              ...(offersFrames ? [[FRAMES, words.paperOfFrames] as const] : []),
              ...Object.keys(PAPERS).map((name) => [name, name] as const),
            ]}
            onChange={(to) => setPaper(to === OF_PAGE || to === FRAMES || isPaper(to) ? to : OWN)}
          />
          {look === undefined ? null : (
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
          emphasis="strong"
          closes={id}
          disabled={isTooMany}
          onClick={() => onPrint({ page: alone ? page : undefined, ...asked })}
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
