/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  cutFonts,
  formatOf,
  type DiagramFormat,
  type Screens,
  type Stage,
  writeDiagram,
} from '@meguri-dev/core';
import { designsOn, type DesignName, hasExports } from '@meguri-dev/core/internal';

import { FileIcon } from '#icons';
import { useId, useState } from '#jsx';
import { Menu, MenuItem, MenuSeparator, SubMenu } from '#najimu-ui';

import { databasedNow } from './databased';
import { DatabaseWindow, type Databased } from './databaseWindow';
import type { DocumentFolder, FileItem } from './diagramEditorProps';
import type { DocumentWindowProps } from './documentWindow';
import type { FileKind, Wanted } from './downloads';
import type { DrawnDocumentProps } from './drawnDocument';
import { drawnPages } from './drawnPages';
import { keysOnceOn } from './keyNames';
import { later } from './later';
import { PictureWindow, type Pictured } from './pictureWindow';
import { presented, type Presented } from './presented';
import { PresentLater } from './presentLater';
import type { PrintLook } from './printing';
import { PrintWindow } from './printWindow';
import { TalkWindow } from './talkWindow';
import type { TemplateWindow } from './templateWindow';
import { useLater } from './useLater';
import type { DiagramWords } from './words';
import { XmlWindow, type Written } from './xmlWindow';

export type FileMenuProps = {
  /** What the drawing is called. */
  name: string;
  stage: Stage | undefined;
  words: DiagramWords;
  readOnly: boolean;
  screens: Screens | undefined;
  /** Whether only the steps of the app are drawn: our templates have none. */
  isLimited: boolean;
  /** The ids of the windows that two of the items open. */
  fromTextId: string;
  templateWindow: TemplateWindow | undefined;
  /** Opens the text beside the drawing, or closes it. */
  onText: () => void;
  onOpen: () => void;
  onSave: (() => void) | undefined;
  /** `chosen` for a picture of what is chosen only. */
  onDownload: (...wanted: Wanted) => void;
  onPrint: (look: PrintLook) => void;
  fileItems: readonly FileItem[] | undefined;
  documentFolder: DocumentFolder | undefined;
};

/** The form of `*.flow.json` is only for a drawing that came in it: another would hardly fit. So is Markdown. */
const FILES: Readonly<Record<DiagramFormat, readonly FileKind[]>> = {
  json: ['json', 'drawio', 'mmd'],
  drawio: ['drawio', 'json', 'mmd'],
  flow: ['flow', 'json', 'drawio'],
  md: ['md', 'json', 'drawio', 'mmd'],
  csv: ['csv', 'json', 'drawio'],
};

const picturedNow = ({ editor }: Stage): Pictured => ({
  ...drawnPages(editor.diagram(), editor.place()),
  chosen: editor.selection(),
  formulas: editor.formulas(),
});

/** The drawing as it is written in a `.drawio` file. Another `turn` puts it in the field again, whatever was typed there. */
const writtenNow = ({ editor }: Stage, before: Written | undefined): Written => ({
  text: writeDiagram(editor.diagram(), 'drawio'),
  turn: (before?.turn ?? 0) + 1,
});

const DesignWindow = later(() => import('./designWindow'));
const DrawnDocument = later<DrawnDocumentProps>(async () => {
  const loaded = await import('./drawnDocument');
  return { View: loaded.DrawnDocument };
});
const documentWindow = () => import('./documentWindow');
function WholeDocument(props: DocumentWindowProps) {
  const parts = useLater(documentWindow);
  return parts === undefined ? null : <parts.DocumentWindow {...props} />;
}

/** What the drawing comes from, and what is made of it. */
export function FileMenu(props: FileMenuProps) {
  const { stage, words, readOnly, isLimited, fromTextId, templateWindow, onSave, onDownload } =
    props;
  const [pictureId, printId, documentId, xmlId] = [useId(), useId(), useId(), useId()];
  const databaseId = useId();
  const [databased, setDatabased] = useState<Databased | undefined>(undefined);
  const [design, setDesign] = useState<DesignName | undefined>(undefined);
  const drawnId = useId();
  const [drawn, setDrawn] = useState(false);
  const [whole, setWhole] = useState(false);
  const [talks, setTalks] = useState(false);
  const [written, setWritten] = useState<Written | undefined>(undefined);
  const [pictured, setPictured] = useState<Pictured | undefined>(undefined);
  const [began, setBegan] = useState<Presented | undefined>(undefined);
  const show = async (): Promise<void> => {
    if (stage === undefined) return;
    const now = picturedNow(stage);
    setPictured(now);
    const [screens, given] = await Promise.all([stage.screenPictures(), cutFonts(now.diagram)]);
    const { diagram, left } = given;
    // What may not be passed on still stands in a PNG, which has no fonts in it
    const fonts = left.length === 0 && now.diagram.fonts !== undefined ? { diagram } : {};
    if (screens.size > 0 || 'diagram' in fonts) setPictured({ ...now, ...fonts, screens });
  };
  const editor = stage?.editor;
  const hasSlides = stage?.commands.hasSlides() === true;
  // The form that the drawing came in is the first
  const inForm = FILES[editor === undefined ? 'json' : formatOf(editor.diagram())];
  /** A table is no picture: it goes into a file of its own kind. */
  const isTable = editor?.drawn().cells !== undefined;
  const files = isTable
    ? [...new Set<FileKind>([...inForm.filter((kind) => kind !== 'mmd'), 'csv'])]
    : inForm;
  return (
    <>
      <Menu label={words.file} icon={<FileIcon />}>
        {readOnly ? null : <MenuItem title={words.open} onClick={props.onOpen} />}
        {onSave === undefined || readOnly ? null : (
          <MenuItem title={words.save} {...keysOnceOn(stage, 'save')} onClick={onSave} />
        )}
        {props.fileItems?.map(({ title, onClick }) => (
          <MenuItem key={title} title={title} onClick={onClick} />
        ))}
        {props.fileItems === undefined ? null : <MenuSeparator />}
        {readOnly ? null : (
          <>
            {templateWindow === undefined ? null : (
              <MenuItem
                title={words.fromTemplate}
                opens={templateWindow.id}
                onClick={templateWindow.ask}
              />
            )}
            {files.includes('md') ? (
              <MenuItem title={words.asDocument} onClick={() => setWhole(true)} />
            ) : null}
            {isLimited ? null : (
              <>
                {/* It stays there when there are slides: a menu whose pressed item is gone does not close */}
                <MenuItem
                  title={hasSlides ? words.addSlide : words.makeSlides}
                  onClick={() => {
                    const count = editor?.diagram().pages.length ?? 0;
                    if (hasSlides) stage.commands.addSlide(words.slideName(count + 1));
                    else setTalks(true);
                  }}
                />
                <SubMenu title={words.byText}>
                  <MenuItem title={words.fromText} opens={fromTextId} />
                  <MenuItem title={words.asText} onClick={props.onText} />
                  <MenuItem
                    title={words.asXml}
                    opens={xmlId}
                    onClick={() => {
                      if (stage !== undefined) setWritten(writtenNow(stage, written));
                    }}
                  />
                </SubMenu>
              </>
            )}
            <MenuSeparator />
          </>
        )}
        {isTable ? null : (
          <MenuItem
            title={words.exportWith}
            opens={pictureId}
            onClick={() => {
              void show();
            }}
          />
        )}
        <SubMenu title={words.downloadAs}>
          {files.map((kind) => (
            <MenuItem key={kind} title={words.downloads[kind]} onClick={() => onDownload(kind)} />
          ))}
          {hasSlides ? (
            <MenuItem title={words.downloads.pptx} onClick={() => onDownload('pptx')} />
          ) : null}
          {isTable || editor === undefined || !hasExports(editor.diagram()) ? null : (
            <MenuItem title={words.downloads.exports} onClick={() => onDownload('exports')} />
          )}
        </SubMenu>
        {stage?.commands.hasDataTables() === true ? (
          <MenuItem
            title={words.asDatabase}
            opens={databaseId}
            onClick={() => setDatabased(databasedNow(stage))}
          />
        ) : null}
        {editor === undefined
          ? null
          : designsOn(editor.page()).map((name) => (
              <MenuItem
                key={name}
                title={words.designs[name].exportIt}
                onClick={() => setDesign(name)}
              />
            ))}
        {isTable || files.includes('md') ? null : (
          <MenuItem title={words.toDocument} onClick={() => setDrawn(true)} />
        )}
        {isTable ? null : (
          <>
            <MenuSeparator />
            <MenuItem
              title={words.print}
              opens={printId}
              onClick={() => {
                void show();
              }}
            />
            <MenuItem
              title={words.present}
              onClick={() => {
                if (stage !== undefined) setBegan(presented(stage, props.screens));
              }}
            />
          </>
        )}
      </Menu>
      {stage === undefined || readOnly ? null : (
        <XmlWindow id={xmlId} stage={stage} written={written} words={words} />
      )}
      {design !== undefined && stage !== undefined ? (
        <DesignWindow
          name={design}
          stage={stage}
          words={words}
          onClose={() => setDesign(undefined)}
        />
      ) : null}
      <DatabaseWindow id={databaseId} of={databased} words={words} />
      <PictureWindow id={pictureId} of={pictured} words={words} onDownload={onDownload} />
      <PrintWindow id={printId} of={pictured} words={words} onPrint={props.onPrint} />
      {talks && stage !== undefined ? (
        <TalkWindow stage={stage} words={words} onClose={() => setTalks(false)} />
      ) : null}
      {drawn && stage !== undefined ? (
        <DrawnDocument
          id={drawnId}
          stage={stage}
          name={props.name}
          folder={props.documentFolder}
          words={words}
          onClose={() => setDrawn(false)}
        />
      ) : null}
      {whole && stage !== undefined ? (
        <WholeDocument
          id={documentId}
          stage={stage}
          words={words}
          onClose={() => setWhole(false)}
        />
      ) : null}
      {began === undefined ? null : (
        <PresentLater began={began} words={words} onClose={() => setBegan(undefined)} />
      )}
    </>
  );
}
