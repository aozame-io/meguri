/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import { Menu, MenuItem, TextField, Tool, ToolButton } from '#najimu-ui';

import { valueOf, type FieldEvent, type KeyEvent } from './events';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

export type PageTabsProps = { stage: Stage; words: DiagramWords; readOnly: boolean };

/** The pages of the drawing, below it. */
export function PageTabs({ stage, words, ...rest }: PageTabsProps) {
  // The tables of a database stand on one page. Others in the file can be seen
  const isOfTables = words.offers?.only !== undefined;
  const readOnly = rest.readOnly || isOfTables;
  const { editor, commands } = stage;
  const { pages } = editor.diagram();
  const now = editor.drawn();
  const [naming, setNaming] = useState(false);
  const tabsRef = useRef<HTMLSpanElement>(null);
  // Taking the field away blurs it, before the next drawing: then it is over already
  const isOpenRef = useRef(false);
  const name = (on: boolean): void => {
    isOpenRef.current = on;
    setNaming(on);
  };
  useEffect(() => {
    const field = tabsRef.current?.querySelector('input') ?? null;
    if (!naming || field === null || field === field.ownerDocument.activeElement) return;
    // Set here and not drawn, so that another drawing leaves what is typed
    field.value = now.name;
    field.focus();
    field.select();
  }, [naming, now.name]);
  const named = (event: FieldEvent): void => {
    if (!isOpenRef.current) return;
    name(false);
    const typed = valueOf(event).trim();
    if (typed !== '' && typed !== now.name) editor.renamePage(now.id, typed);
  };
  const hasSlides = commands.hasSlides();
  const at = pages.indexOf(now);
  /** There can be many slides, and the list has pictures of them: here is only which one is shown. */
  const shown = pages.filter((page) => !hasSlides || (naming && page === now));
  const turn = (by: 1 | -1): void => {
    const next = pages[at + by];
    if (next !== undefined) commands.openPage(next.id);
  };
  if (isOfTables && pages.length < 2) return null;
  return (
    <nav className={s['pages']} aria-label={words.pages}>
      {hasSlides ? (
        <>
          <ToolButton
            icon={<ChevronLeftIcon />}
            label={words.previousPage}
            disabled={at <= 0}
            onClick={() => turn(-1)}
          />
          <span className={s['at']}>{`${String(at + 1)} / ${String(pages.length)}`}</span>
          <ToolButton
            icon={<ChevronRightIcon />}
            label={words.nextPage}
            disabled={at >= pages.length - 1}
            onClick={() => turn(1)}
          />
        </>
      ) : null}
      <span ref={tabsRef} className={s['tabs']}>
        {shown.map((page) =>
          naming && page.id === now.id ? (
            <TextField
              key={page.id}
              className={s['page-name']}
              aria-label={words.renamePage}
              onBlur={named}
              onKeyDown={(event: KeyEvent) => {
                if (event.key === 'Enter') named(event);
                if (event.key === 'Escape') name(false);
              }}
            />
          ) : (
            <Tool
              key={page.id}
              className={s['page']}
              active={page.id === now.id}
              aria-current={page.id === now.id ? 'page' : undefined}
              onClick={(event: { detail: number }) => {
                if (page.id !== now.id) editor.showPage(page.id);
                // The second press of a double click
                else if (event.detail === 2 && !readOnly) name(true);
              }}
            >
              {page.name}
            </Tool>
          ),
        )}
      </span>
      {readOnly ? null : (
        <>
          <ToolButton
            icon={<PlusIcon />}
            label={hasSlides ? words.addSlide : words.addPage}
            onClick={() => {
              if (hasSlides) commands.addSlide(words.slideName(pages.length + 1));
              else editor.addPage(words.pageName(pages.length + 1));
            }}
          />
          <ToolButton
            icon={<PencilIcon />}
            label={words.renamePage}
            onClick={() => {
              name(true);
            }}
          />
          <ToolButton
            icon={<TrashIcon />}
            label={words.removePage}
            disabled={pages.length < 2}
            onClick={() => editor.removePage(now.id)}
          />
          <Menu label={words.pageMenu} icon={<EllipsisIcon />}>
            <MenuItem
              title={words.duplicatePage}
              onClick={() => commands.duplicatePage(words.copiedPage(now.name))}
            />
            {commands.canMovePage(-1) ? (
              <MenuItem title={words.pageBack} onClick={() => commands.movePage(-1)} />
            ) : null}
            {commands.canMovePage(1) ? (
              <MenuItem title={words.pageOn} onClick={() => commands.movePage(1)} />
            ) : null}
          </Menu>
        </>
      )}
    </nav>
  );
}
