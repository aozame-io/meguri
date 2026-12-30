/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { type Editor, type FontFile, fontFrom, withFonts } from '@meguri-dev/core';
import { askFonts, canAskFonts, hasLocalFont, localFontFiles } from '@meguri-dev/core/later';

import { EllipsisIcon } from '#icons';
import { useState } from '#jsx';
import { Menu, MenuItem, Notice } from '#najimu-ui';

import { askFiles } from './askFiles';
import { ChooseRow } from './fields';
import { FontNotes } from './fontNotes';
import { fontsFor } from './fonts';
import { type Font, OtherFont } from './otherFont';
import type { DiagramWords } from './words';

import s from './panel.module.css';

const OTHER = 'other…';

type FontRowsProps = {
  editor: Editor;
  words: DiagramWords;
  family: string;
  set: (font: Font, group?: string) => void;
};

/** Which font it is, with more of them by their names, from files and from the computer. */
export function FontRows({ editor, words, family, set }: FontRowsProps) {
  const [failed, setFailed] = useState<'noFont' | 'noFonts' | undefined>(undefined);
  const [isAsking, setIsAsking] = useState(false);
  const { fonts = [] } = editor.diagram();
  const isIn = fonts.some((font) => font.family === family);
  const bring = (more: readonly FontFile[], group?: string): void =>
    editor.editAll(
      (diagram) => ({ ...diagram, fonts: withFonts(diagram.fonts ?? [], more) }),
      group,
    );
  const open = async (files: readonly File[]): Promise<void> => {
    const read = await Promise.all(files.map((file) => fontFrom(file)));
    const found = read.flatMap((font) => font ?? []);
    const [first] = found;
    if (found.length < files.length) setFailed('noFont');
    if (first === undefined) return;
    // One step to go back from
    const group = `font ${first.id}`;
    bring(found, group);
    set({ family: first.family, fontSource: undefined }, group);
  };
  const openFiles = (): void => {
    setFailed(undefined);
    askFiles({
      accept: '.ttf,.otf,.woff,.woff2',
      multiple: true,
      onFiles: (files) => void open(files),
    });
  };
  const ask = async (): Promise<void> => setFailed((await askFonts()) ? undefined : 'noFonts');
  const bringLocal = async (): Promise<void> => {
    const found = await localFontFiles(family);
    setFailed(found.length === 0 ? 'noFont' : undefined);
    if (found.length > 0) bring(found);
  };
  const remove = (): void =>
    editor.editAll((diagram) => {
      const left = (diagram.fonts ?? []).filter((font) => font.family !== family);
      return { ...diagram, fonts: left.length === 0 ? undefined : left };
    });
  return (
    <>
      <div className={s['with-menu']}>
        <ChooseRow
          label={words.font}
          value={isAsking ? OTHER : family}
          options={[...fontsFor(words, editor.diagram(), family), [OTHER, words.otherFont]]}
          onChange={(next) => {
            setIsAsking(next === OTHER);
            if (next !== OTHER && next !== family) set({ family: next, fontSource: undefined });
          }}
        />
        <Menu label={words.fontMenu} icon={<EllipsisIcon />}>
          <MenuItem title={words.openFont} onClick={openFiles} />
          {canAskFonts() ? <MenuItem title={words.askFonts} onClick={() => void ask()} /> : null}
          {!isIn && hasLocalFont(family) ? (
            <MenuItem title={words.bringFont(family)} onClick={() => void bringLocal()} />
          ) : null}
          {isIn ? <MenuItem title={words.removeFont(family)} onClick={remove} /> : null}
        </Menu>
      </div>
      {isAsking ? (
        <OtherFont
          words={words}
          onUse={(font) => {
            setIsAsking(false);
            set(font);
          }}
        />
      ) : null}
      <FontNotes editor={editor} words={words} family={family} />
      {failed === undefined ? null : (
        <Notice tone="danger" alert onClose={() => setFailed(undefined)}>
          {words[failed]}
        </Notice>
      )}
    </>
  );
}
