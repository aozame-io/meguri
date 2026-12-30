/** Our drawings to begin with: how they are read, looked for and put on the page. */
import type { Stage, Thing } from '@meguri-dev/core';
import { type Language, nameOf, readTemplates, type Template } from '@meguri-dev/core/internal';

import { useEffect, useState } from '#jsx';

import { goesBy } from './offered';

/** Whether nothing is on the page yet. */
export const isBare = ({ editor }: Stage): boolean =>
  editor.page().things.every(({ kind }) => kind === 'layer');

/** Puts a whole drawing on the page. One that is the first there needs no place, so it is not left chosen. */
export function begin(stage: Stage, things: readonly Thing[]): void {
  const { editor, commands } = stage;
  const wasBare = isBare(stage);
  commands.stampBelow(things);
  if (wasBare) editor.select([]);
  commands.fit();
}

/** They are read when somebody asks for them. */
export function useOurs(isAsked: boolean): readonly Template[] {
  const [ours, setOurs] = useState<readonly Template[]>([]);
  useEffect(() => {
    if (!isAsked) return undefined;
    let isNow = true;
    const load = async (): Promise<void> => {
      const read = await readTemplates();
      if (isNow) setOurs(read);
    };
    void load();
    return () => {
      isNow = false;
    };
  }, [isAsked]);
  return ours;
}

/** Those that go by what was typed, by their name in the language of the reader or in English. */
export const templatesFor = (
  wanted: string,
  ours: readonly Template[],
  language: Language,
): Template[] =>
  ours.filter((one) => goesBy(wanted, `${nameOf(one, language)} ${nameOf(one, 'en')}`));
