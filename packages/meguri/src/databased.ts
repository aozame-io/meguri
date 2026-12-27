import type { Stage } from '@meguri-dev/core';

import type { Databased } from './databaseWindow';

/** The tables of the page as they are now, for the window that writes them out. */
export const databasedNow = ({ editor, commands }: Stage): Databased => ({
  things: editor.page().things,
  problems: commands.databaseProblems().length,
  name: editor.page().name,
});
