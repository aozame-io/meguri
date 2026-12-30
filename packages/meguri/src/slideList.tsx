/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { drawSvg, type Diagram, type Formulas, type Page, type Stage } from '@meguri-dev/core';
import { logosNow, plain, SLIDE_LAYOUTS } from '@meguri-dev/core/internal';

import { EllipsisIcon, PlusIcon } from '#icons';
import { useEffect, useRef } from '#jsx';
import { Menu, MenuItem, PictureCard } from '#najimu-ui';

import { dragLine } from './dragEntry';
import type { KeyEvent, PressEvent } from './events';
import type { DiagramWords } from './words';

import s from './slideList.module.css';

type Picture = {
  readonly formulas: Formulas | undefined;
  readonly logos: object;
  readonly src: string;
};
/** A page that did not change is not drawn again. */
const pictures = new WeakMap<Page, Picture>();
function pictureOf(diagram: Diagram, page: Page, formulas: Formulas | undefined): string {
  const known = pictures.get(page);
  if (known !== undefined && known.formulas === formulas && known.logos === logosNow())
    return known.src;
  const svg = drawSvg(diagram, { page: diagram.pages.indexOf(page), formulas });
  const src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  pictures.set(page, { formulas, logos: logosNow(), src });
  return src;
}

/** What is written as its title, or else its name. */
function titleOf({ name, things }: Page): string {
  const title = things.find((thing) => thing.kind === 'shape' && thing.slot === 'title');
  const written = title === undefined ? '' : plain(title.text).trim().replaceAll(/\s+/gu, ' ');
  return written === '' ? name : written;
}

export type SlideListProps = { stage: Stage; words: DiagramWords };
/** The slides as small pictures: to show one, to put it elsewhere, and to add more. */
export function SlideList({ stage, words }: SlideListProps) {
  const { editor, commands } = stage;
  const diagram = editor.diagram();
  const { pages } = diagram;
  const now = editor.drawn();
  const listRef = useRef<HTMLOListElement>(null);
  /** What a key in the list began to change: the focus goes to the slide that is shown once that is done. */
  const leftRef = useRef<{ pages: readonly Page[]; now: string } | undefined>(undefined);
  useEffect(() => {
    const shown = listRef.current?.querySelector<HTMLElement>('[aria-current]');
    shown?.scrollIntoView({ block: 'nearest' });
    const left = leftRef.current;
    if (left === undefined || (left.pages === pages && left.now === now.id)) return;
    leftRef.current = undefined;
    shown?.focus();
  });
  const press = (event: KeyEvent & { altKey: boolean }): void => {
    const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : undefined;
    const isRemoving = event.key === 'Delete' || event.key === 'Backspace';
    if (by === undefined && !isRemoving) return;
    event.preventDefault();
    const next = by === undefined ? undefined : pages[pages.indexOf(now) + by];
    if (by === undefined ? pages.length < 2 : next === undefined) return;
    leftRef.current = { pages, now: now.id };
    if (by === undefined) editor.removePage(now.id);
    else if (event.altKey) commands.movePage(by);
    else if (next !== undefined) commands.openPage(next.id);
  };
  return (
    <div className={s['slides']}>
      <div className={s['tools']}>
        <Menu label={words.addSlide} icon={<PlusIcon />}>
          {SLIDE_LAYOUTS.map((layout) => (
            <MenuItem
              key={layout}
              title={words.slideLayouts[layout]}
              onClick={() => commands.addSlide(words.slideName(pages.length + 1), layout)}
            />
          ))}
        </Menu>
        <Menu label={words.slideMenu} icon={<EllipsisIcon />}>
          <MenuItem
            title={words.duplicatePage}
            onClick={() => commands.duplicatePage(words.slideName(pages.length + 1))}
          />
          {commands.canMovePage(-1) ? (
            <MenuItem title={words.pageBack} onClick={() => commands.movePage(-1)} />
          ) : null}
          {commands.canMovePage(1) ? (
            <MenuItem title={words.pageOn} onClick={() => commands.movePage(1)} />
          ) : null}
          {pages.length < 2 ? null : (
            <MenuItem title={words.removePage} onClick={() => editor.removePage(now.id)} />
          )}
        </Menu>
      </div>
      <ol ref={listRef} className={s['list']} aria-label={words.slides}>
        {pages.map((page, i) => (
          <li key={page.id} className={s['item']} data-entry={page.id}>
            <span className={s['number']} aria-hidden="true">
              {i + 1}
            </span>
            <PictureCard
              size="s"
              className={s['slide']}
              title={<span className={s['title']}>{titleOf(page)}</span>}
              ratio={page.slide === undefined ? 16 / 9 : page.slide.width / page.slide.height}
              aria-label={words.slideLabel(i + 1, titleOf(page))}
              current={page.id === now.id}
              onKeyDown={press}
              onPointerDown={(event: PressEvent) =>
                dragLine(event, {
                  canHold: () => false,
                  canDrop: ({ id }) => id !== page.id,
                  drop: ({ id, where }) => {
                    const next = pages[pages.findIndex((one) => one.id === id) + 1];
                    commands.putPage(page.id, where === 'before' ? id : next?.id);
                  },
                })
              }
              onClick={() => commands.openPage(page.id)}
              picture={
                <img src={pictureOf(diagram, page, editor.formulas())} alt="" draggable={false} />
              }
            />
          </li>
        ))}
      </ol>
    </div>
  );
}
