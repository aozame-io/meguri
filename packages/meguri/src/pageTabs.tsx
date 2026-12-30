/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Page, Stage } from '@meguri-dev/core';
import type { PageRun, PageSpot } from '@meguri-dev/core/internal';

import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import {
  Heading,
  Menu,
  MenuItem,
  MenuSeparator,
  RowButton,
  TextField,
  Tool,
  ToolButton,
} from '#najimu-ui';

import { cx } from './cx';
import { dragLine } from './dragEntry';
import { valueOf, type FieldEvent, type KeyEvent, type PressEvent } from './events';
import { FolderItems } from './pageFolderItems';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

export type PageTabsProps = {
  stage: Stage;
  words: DiagramWords;
  readOnly: boolean;
  /** One below the other, in the panel on the left. */
  isList?: boolean;
};

const [PAGE, FOLDER] = ['page ', 'folder '];
const pageEntry = (id: string): string => `${PAGE}${id}`;
const folderEntry = (name: string): string => `${FOLDER}${name}`;

/** The pages of the drawing: below it, or in the panel beside it. */
export function PageTabs({ stage, words, readOnly, isList = false }: PageTabsProps) {
  const { editor, commands } = stage;
  const { pages } = editor.diagram();
  const now = editor.drawn();
  const [naming, setNaming] = useState<'page' | 'folder' | undefined>(undefined);
  /** The folders of which only the page that is shown is seen. */
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const tabsRef = useRef<HTMLSpanElement>(null);
  // Taking the field away blurs it, before the next drawing: then it is over already
  const isOpenRef = useRef(false);
  const name = (what: typeof naming): void => {
    isOpenRef.current = what !== undefined;
    setNaming(what);
  };
  const nameNow = naming === 'folder' ? (now.folder ?? '') : now.name;
  useEffect(() => {
    const field = tabsRef.current?.querySelector('input') ?? null;
    if (naming === undefined || field === null || field === field.ownerDocument.activeElement)
      return;
    // Set here and not drawn, so that another drawing leaves what is typed
    field.value = nameNow;
    field.focus();
    field.select();
  }, [naming, nameNow]);
  const named = (event: FieldEvent): void => {
    if (!isOpenRef.current) return;
    name(undefined);
    const typed = valueOf(event).trim();
    if (typed === '' || typed === nameNow) return;
    if (naming === 'folder') commands.renameFolder(nameNow, typed);
    else editor.renamePage(now.id, typed);
  };
  const hasSlides = commands.hasSlides();
  const at = pages.indexOf(now);
  const drag = (event: PressEvent, what: PageSpot['beside']): void => {
    if (readOnly) return;
    const own = 'page' in what ? pageEntry(what.page) : folderEntry(what.folder);
    dragLine(event, {
      isAcross: !isList,
      canHold: () => false,
      canDrop: ({ id }) => id !== own,
      drop: ({ id, where }) => {
        const beside = id.startsWith(PAGE)
          ? { page: id.slice(PAGE.length) }
          : { folder: id.slice(FOLDER.length) };
        commands.placePages(what, { beside, where: where === 'before' ? where : 'after' });
      },
    });
  };
  const turn = (by: 1 | -1): void => {
    const next = pages[at + by];
    if (next !== undefined) commands.openPage(next.id);
  };
  const nameField = (
    <TextField
      key="name"
      className={s['page-name']}
      aria-label={naming === 'folder' ? words.renameFolder : words.renamePage}
      onBlur={named}
      onKeyDown={(event: KeyEvent) => {
        if (event.key === 'Enter') named(event);
        if (event.key === 'Escape') name(undefined);
      }}
    />
  );
  const tabOf = (page: Page) => {
    const isNow = page.id === now.id;
    if (naming === 'page' && isNow) return nameField;
    const given = {
      'data-entry': pageEntry(page.id),
      onPointerDown: (event: PressEvent) => drag(event, { page: page.id }),
      onClick: (event: { detail: number }) => {
        if (!isNow) editor.showPage(page.id);
        // The second press of a double click
        else if (event.detail === 2 && !readOnly) name('page');
      },
    };
    return isList ? (
      <RowButton key={page.id} {...given} size="s" truncate title={page.name} current={isNow} />
    ) : (
      <Tool
        key={page.id}
        {...given}
        className={s['page']}
        active={isNow}
        aria-current={isNow ? 'true' : undefined}
      >
        {page.name}
      </Tool>
    );
  };
  const runOf = ({ folder, pages: inside }: PageRun) => {
    if (folder === undefined) return inside.map(tabOf);
    const isFolded = folded.has(folder);
    const isNamed = naming === 'folder' && inside.includes(now);
    const given = {
      'aria-expanded': !isFolded,
      'data-entry': folderEntry(folder),
      onPointerDown: (event: PressEvent) => drag(event, { folder }),
      onClick: () => {
        const others = [...folded].filter((one) => one !== folder);
        setFolded(new Set(isFolded ? others : [...others, folder]));
      },
    };
    const hint = isFolded ? words.openFolder(folder) : words.closeFolder(folder);
    const arrow = isFolded ? <ChevronRightIcon /> : <ChevronDownIcon />;
    return (
      <span
        key={`folder ${inside[0]?.id ?? ''}`}
        role="group"
        aria-label={folder}
        className={s['folder']}
      >
        {isNamed ? (
          nameField
        ) : isList ? (
          <RowButton
            {...given}
            size="s"
            truncate
            className={s['folder-row']}
            title={<span title={hint}>{folder}</span>}
            icon={arrow}
          />
        ) : (
          <Tool {...given} className={cx(s['page'], s['folder-name'])} title={hint}>
            {arrow}
            {folder}
          </Tool>
        )}
        {inside.filter((page) => !isFolded || page === now).map(tabOf)}
      </span>
    );
  };
  const add = (
    <ToolButton
      icon={<PlusIcon />}
      label={hasSlides ? words.addSlide : words.addPage}
      onClick={() => {
        if (hasSlides) commands.addSlide(words.slideName(pages.length + 1));
        else editor.addPage(words.pageName(pages.length + 1));
      }}
    />
  );
  const items = (
    <>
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
      {hasSlides ? null : <FolderItems stage={stage} words={words} onName={() => name('folder')} />}
    </>
  );
  if (isList)
    return (
      <nav className={s['page-list']} aria-label={words.pages}>
        <div className={s['page-head']}>
          <Heading level={3} className={s['page-title']}>
            {words.pages}
          </Heading>
          <Menu label={words.pageMenu} icon={<EllipsisIcon />} align="end">
            <MenuItem title={words.renamePage} onClick={() => name('page')} />
            {items}
            {pages.length < 2 ? null : (
              <>
                <MenuSeparator />
                <MenuItem
                  title={words.removePage}
                  tone="danger"
                  onClick={() => editor.removePage(now.id)}
                />
              </>
            )}
          </Menu>
          {add}
        </div>
        <span ref={tabsRef} className={cx(s['tabs'], s['is-list'])}>
          {commands.pageRuns().map(runOf)}
        </span>
      </nav>
    );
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
        {hasSlides ? (naming === 'page' ? nameField : null) : commands.pageRuns().map(runOf)}
      </span>
      {readOnly ? null : (
        <>
          {add}
          <ToolButton
            icon={<PencilIcon />}
            label={words.renamePage}
            onClick={() => {
              name('page');
            }}
          />
          <ToolButton
            icon={<TrashIcon />}
            label={words.removePage}
            disabled={pages.length < 2}
            onClick={() => editor.removePage(now.id)}
          />
          <Menu label={words.pageMenu} icon={<EllipsisIcon />}>
            {items}
          </Menu>
        </>
      )}
    </nav>
  );
}
