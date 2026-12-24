/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { drawSvg, type Diagram, type Formulas } from '@meguri-dev/core';

import { useState } from '#jsx';
import { Button, Choice, Dialog, DialogActions, Muted } from '#soroe-ui';

import type { PictureLook, Wanted } from './downloads';
import { ChooseRow, NumberRow } from './fields';
import type { DiagramWords } from './words';

import s from './picture.module.css';

/** What there was when the window was opened. */
export type Pictured = {
  readonly diagram: Diagram;
  /** The place of the page, from 0. */
  readonly page: number;
  readonly chosen: readonly string[];
  readonly formulas: Formulas | undefined;
};
type PictureWindowProps = {
  id: string;
  /** Nothing before it was opened for the first time. */
  of: Pictured | undefined;
  words: DiagramWords;
  onDownload: (...wanted: Wanted) => void;
};

const SCALES = ['1', '2', '3', '4'] as const;
const SIDES = ['width', 'height'] as const;
/** As large as the picture says of itself. */
const sizeOf = (svg: string): [number, number] => {
  const [width = 1, height = 1] = SIDES.map((side) =>
    Number(new RegExp(`^<svg[^>]* ${side}="(?<size>[\\d.]+)"`, 'u').exec(svg)?.groups?.['size']),
  );
  return [width, height];
};

type FormProps = Omit<PictureWindowProps, 'of'> & { of: Pictured };
function PictureForm({ id, of, words, onDownload }: FormProps) {
  const [kind, setKind] = useState<'png' | 'svg'>('png');
  const [chosen, setChosen] = useState(of.chosen.length > 0);
  const [scale, setScale] = useState(2);
  const [margin, setMargin] = useState(10);
  const [clear, setClear] = useState(false);
  const [dark, setDark] = useState(false);
  const [editable, setEditable] = useState(false);
  const look: PictureLook = {
    margin,
    scale,
    background: clear ? 'none' : undefined,
    theme: dark ? 'dark' : 'light',
  };
  const { diagram, page, formulas } = of;
  const only = chosen ? of.chosen : undefined;
  const svg = drawSvg(diagram, { ...look, page, only, formulas });
  // A PNG is white behind where the page says nothing, an SVG has nothing there
  const isBare = clear || (kind === 'svg' && diagram.pages[page]?.background === undefined);
  const [width, height] = sizeOf(svg).map((side) =>
    Math.ceil(kind === 'png' ? side * scale : side),
  );
  return (
    <>
      <div className={s['window']}>
        <figure className={s['preview']} data-paper={isBare ? 'none' : dark ? 'dark' : 'light'}>
          <img src={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt={words.preview} />
        </figure>
        <div className={s['rows']}>
          <ChooseRow
            label={words.fileKind}
            value={kind}
            options={[
              ['png', 'PNG'],
              ['svg', 'SVG'],
            ]}
            onChange={(to) => setKind(to === 'svg' ? 'svg' : 'png')}
          />
          {of.chosen.length === 0 ? null : (
            <ChooseRow
              label={words.pictureOf}
              value={chosen ? 'chosen' : 'page'}
              options={[
                ['page', words.wholePage],
                ['chosen', words.onlyChosen],
              ]}
              onChange={(to) => setChosen(to === 'chosen')}
            />
          )}
          {kind === 'svg' ? null : (
            <ChooseRow
              label={words.pictureScale}
              value={String(scale)}
              options={SCALES.map((one) => [one, `${one}×`])}
              onChange={(to) => setScale(Number(to))}
            />
          )}
          <NumberRow
            label={words.margin}
            value={margin}
            min={0}
            max={1000}
            unit="px"
            onChange={setMargin}
          />
          <ChooseRow
            label={words.behind}
            value={clear ? 'none' : 'page'}
            options={[
              ['page', words.asThePage],
              ['none', words.transparent],
            ]}
            onChange={(to) => setClear(to === 'none')}
          />
          <ChooseRow
            label={words.colorsFor}
            value={dark ? 'dark' : 'light'}
            options={[
              ['light', words.lightPage],
              ['dark', words.darkPage],
            ]}
            onChange={(to) => setDark(to === 'dark')}
          />
          <Choice type="checkbox" checked={editable} onChange={setEditable}>
            {words.canEdit}
          </Choice>
          <div role="status">
            <Muted>{words.pictureSize(width ?? 1, height ?? 1)}</Muted>
          </div>
        </div>
      </div>
      <DialogActions>
        <Button closes={id}>{words.cancel}</Button>
        <Button
          tone="primary"
          closes={id}
          onClick={() => onDownload(editable ? `drawio.${kind}` : kind, chosen, look)}
        >
          {words.download}
        </Button>
      </DialogActions>
    </>
  );
}

/** A window that shows the picture before it is downloaded, with what can be said about it. */
export function PictureWindow({ of, ...rest }: PictureWindowProps) {
  const { id, words } = rest;
  return (
    <Dialog id={id} title={words.pictureWith} wide>
      {of === undefined ? null : <PictureForm {...rest} of={of} />}
    </Dialog>
  );
}
