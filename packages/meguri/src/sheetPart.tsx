/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Page } from '@meguri-dev/core';
import { PICTURES, picturesOf } from '@meguri-dev/core/internal';

import { useRef } from '#jsx';
import { Button, Disclosure } from '#najimu-ui';

import { filesOf, type FieldEvent } from './events';
import { ChooseRow, NumberRow } from './fields';
import type { PanelProps } from './formatParts';
import { mmOf, paperFrom, PAPERS, type Paper } from './sheets';

import s from './panel.module.css';

const NONE = 'none';
const OTHER = 'other';
const PICTURE = 'picture';
const isPaper = (name: string): name is Paper => name in PAPERS;
type Sheet = NonNullable<Page['paper']>;
const sheetOf = (name: Paper): Sheet => {
  const [width, height] = PAPERS[name];
  return { width: paperFrom(width), height: paperFrom(height) };
};
const turned = ({ width, height }: Sheet): Sheet => ({ width: height, height: width });
/** Files round the sides in their own way. */
const isNear = (a: Sheet, b: Sheet): boolean =>
  Math.abs(a.width - b.width) <= 1 && Math.abs(a.height - b.height) <= 1;
const nameOf = (sheet: Sheet): Paper | undefined =>
  Object.keys(PAPERS)
    .filter(isPaper)
    .find((name) => isNear(sheetOf(name), sheet) || isNear(turned(sheetOf(name)), sheet));
/** How wide a picture is at first, on a page without sheets. */
const WIDE = 800;

/** The sheets of paper that the page is for, and what lies behind the drawing. A slide has its own. */
export function SheetPart({ editor, words }: PanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const page = editor.page();
  if (page.slide !== undefined) return null;
  const { paper, backdrop } = page;
  const set = (change: Partial<Page>, group?: string): void => {
    editor.edit((now) => ({ ...now, ...change }), group === undefined ? {} : { group });
  };
  const others = editor.diagram().pages.filter(({ id }) => id !== page.id);
  const picture = backdrop !== undefined && 'image' in backdrop ? backdrop : undefined;
  const bring = async (files: readonly File[]): Promise<void> => {
    const [found] = await picturesOf(files.slice(0, 1), document);
    if (found?.image === undefined) return;
    const width = editor.page().paper?.width ?? WIDE;
    const height = (width * found.box.height) / found.box.width;
    set({ backdrop: { image: found.image, box: { x: 0, y: 0, width, height } } });
  };
  const side = (name: 'width' | 'height', label: string, sheet: Sheet) => (
    <NumberRow
      label={label}
      value={Math.round(mmOf(sheet[name]))}
      min={20}
      max={5000}
      unit="mm"
      onChange={(mm) => set({ paper: { ...sheet, [name]: paperFrom(mm) } }, `paper ${name}`)}
    />
  );
  const place = (name: 'x' | 'y' | 'width', label: string, of: NonNullable<typeof picture>) => (
    <NumberRow
      label={label}
      value={of.box[name]}
      {...(name === 'width' ? { min: 1 } : {})}
      onChange={(value) => {
        const box = { ...of.box, [name]: value };
        // It keeps its form
        const height = (of.box.height * box.width) / of.box.width;
        set({ backdrop: { ...of, box: { ...box, height } } }, `backdrop ${name}`);
      }}
    />
  );
  return (
    <section className={s['part']} aria-label={words.sheets}>
      <Disclosure
        title={words.sheets}
        level={3}
        open={paper !== undefined || backdrop !== undefined}
      >
        <div className={s['inside']}>
          <ChooseRow
            label={words.paper}
            value={paper === undefined ? NONE : (nameOf(paper) ?? OTHER)}
            options={[
              [NONE, words.noSheets],
              ...Object.keys(PAPERS).map((name) => [name, name] as const),
              ...(paper !== undefined && nameOf(paper) === undefined
                ? [[OTHER, words.otherSheet] as const]
                : []),
            ]}
            onChange={(to) => {
              if (to === NONE) set({ paper: undefined });
              if (!isPaper(to)) return;
              const isWide = paper !== undefined && paper.width > paper.height;
              set({ paper: isWide ? turned(sheetOf(to)) : sheetOf(to) });
            }}
          />
          {paper === undefined ? null : (
            <>
              {side('width', words.sheetWidth, paper)}
              {side('height', words.sheetHeight, paper)}
              <Button size="s" onClick={() => set({ paper: turned(paper) })}>
                {words.turnSheet}
              </Button>
            </>
          )}
          <ChooseRow
            label={words.behindPage}
            value={
              backdrop === undefined
                ? NONE
                : 'image' in backdrop
                  ? PICTURE
                  : `page ${backdrop.page}`
            }
            options={[
              [NONE, words.nothingBehind],
              ...(picture === undefined ? [] : [[PICTURE, words.pictureBehind] as const]),
              ...others.map(({ id, name }) => [`page ${id}`, name] as const),
            ]}
            onChange={(to) => {
              if (to === NONE) set({ backdrop: undefined });
              if (to.startsWith('page ')) set({ backdrop: { page: to.slice('page '.length) } });
            }}
          />
          {picture === undefined ? null : (
            <>
              {place('width', words.pictureWidth, picture)}
              <div className={s['pairs']}>
                {place('x', words.x, picture)}
                {place('y', words.y, picture)}
              </div>
            </>
          )}
          <Button size="s" onClick={() => fileRef.current?.click()}>
            {words.choosePicture}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept={PICTURES}
            hidden
            onChange={(event: FieldEvent) => void bring(filesOf(event))}
          />
        </div>
      </Disclosure>
    </section>
  );
}
