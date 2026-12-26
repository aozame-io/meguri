/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Diagram, Stage } from '@meguri-dev/core';

import { MenuItem, MenuSeparator } from '#najimu-ui';

/** Where the menu was asked for. */
export type MenuPlace = {
  diagram: Diagram;
  /** The id of the page that is shown. */
  page: string;
  /** The ids of the chosen shapes and lines; empty on an empty place. */
  chosen: readonly string[];
};
/** Something that the app does, by its name. One with `edit` changes the drawing in one step to undo, and is not there with `readOnly`. */
export type AppMenuItem = {
  title: string;
  onClick?: () => void;
  /** Returns the drawing as it is to be. */
  edit?: (diagram: Diagram) => Diagram;
};
export type MenuItemsOf = (place: MenuPlace) => readonly AppMenuItem[];

/** What the app has put into the menu of the drawing, below ours. */
export function AppMenu({ stage, items }: { stage: Stage; items: MenuItemsOf | undefined }) {
  const { editor } = stage;
  const all =
    items?.({
      diagram: editor.diagram(),
      page: editor.page().id,
      chosen: editor.selection(),
    }) ?? [];
  const shown = all.filter(({ edit }) => edit === undefined || !editor.state().fixed);
  if (shown.length === 0) return null;
  return (
    <>
      <MenuSeparator />
      {shown.map(({ title, onClick, edit }) => (
        <MenuItem
          key={title}
          title={title}
          onClick={() => {
            if (edit !== undefined) editor.editAll(edit);
            onClick?.();
          }}
        />
      ))}
    </>
  );
}
