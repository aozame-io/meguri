/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { formatOf, type DiagramFormat, type Screens, type Stage } from '@meguri-dev/core';

import { FileIcon } from '#icons';
import { useState } from '#jsx';
import { Menu, MenuItem, MenuSeparator } from '#soroe-ui';

import type { DownloadKind } from './downloads';
import { PresentWindow, type Presented } from './presentWindow';
import type { DiagramWords } from './words';

export type FileMenuProps = {
  stage: Stage | undefined;
  words: DiagramWords;
  readOnly: boolean;
  screens: Screens | undefined;
  /** The ids of the windows that two of the items open. */
  fromTextId: string;
  fromTemplateId: string;
  onTemplates: () => void;
  onOpen: () => void;
  onSave: (() => void) | undefined;
  /** `chosen` for a picture of what is chosen only. */
  onDownload: (kind: DownloadKind, chosen?: boolean) => void;
  onPrint: () => void;
};

/** The form of `*.flow.json` is only for a drawing that came in it: another would hardly fit. */
const FILES: Readonly<Record<DiagramFormat, readonly DownloadKind[]>> = {
  json: ['json', 'drawio'],
  drawio: ['drawio', 'json'],
  flow: ['flow', 'json', 'drawio'],
};
const PICTURES: readonly DownloadKind[] = ['png', 'svg', 'drawio.png', 'drawio.svg'];

const presented = ({ editor }: Stage, screens: Screens | undefined): Presented => ({
  diagram: editor.diagram(),
  page: editor.page().id,
  screens,
  formulas: editor.formulas(),
  whitePaper: editor.state().whitePaper,
});

/** What the drawing comes from, and what is made of it. */
export function FileMenu(props: FileMenuProps) {
  const { stage, words, readOnly, fromTextId, fromTemplateId, onSave, onDownload } = props;
  const [began, setBegan] = useState<Presented | undefined>(undefined);
  const editor = stage?.editor;
  const nothing = (editor?.selection().length ?? 0) === 0;
  // The form that the drawing came in is the first
  const files = FILES[editor === undefined ? 'json' : formatOf(editor.diagram())];
  return (
    <>
      <Menu label={words.file} icon={<FileIcon />}>
        {readOnly ? null : <MenuItem title={words.open} onClick={props.onOpen} />}
        {onSave === undefined || readOnly ? null : <MenuItem title={words.save} onClick={onSave} />}
        {readOnly ? null : (
          <>
            <MenuItem
              title={words.fromTemplate}
              opens={fromTemplateId}
              onClick={props.onTemplates}
            />
            <MenuItem title={words.fromText} opens={fromTextId} />
            <MenuSeparator />
          </>
        )}
        {files.map((kind) => (
          <MenuItem key={kind} title={words.downloads[kind]} onClick={() => onDownload(kind)} />
        ))}
        <MenuSeparator />
        {PICTURES.map((kind) => (
          <MenuItem key={kind} title={words.downloads[kind]} onClick={() => onDownload(kind)} />
        ))}
        {nothing ? null : (
          <>
            <MenuItem title={words.chosenPng} onClick={() => onDownload('png', true)} />
            <MenuItem title={words.chosenSvg} onClick={() => onDownload('svg', true)} />
          </>
        )}
        <MenuSeparator />
        <MenuItem title={words.print} onClick={props.onPrint} />
        <MenuItem
          title={words.present}
          onClick={() => {
            if (stage !== undefined) setBegan(presented(stage, props.screens));
          }}
        />
      </Menu>
      {began === undefined ? null : (
        <PresentWindow began={began} words={words} onClose={() => setBegan(undefined)} />
      )}
    </>
  );
}
