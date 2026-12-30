/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { type OwnShape, readLibrary, type Stage, writeLibrary } from '@meguri-dev/core';
import { plain } from '@meguri-dev/core/internal';

import { EllipsisIcon, PlusIcon, TrashIcon } from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import { Heading, Menu, MenuItem, RowButton, ToolButton } from '#najimu-ui';

import { dragIn } from './dragIn';
import type { ClickEvent, OnAdded, PressEvent } from './events';
import { FilePick } from './filePick';
import { NOTHING, opened, type Read } from './keptDrawing';
import { askFile, saveText } from './save';
import type { DiagramWords } from './words';

import s from './palette.module.css';

type OneProps = {
  shape: OwnShape;
  stage: () => Stage | undefined;
  words: DiagramWords;
  onAdded: OnAdded;
  onRemove: () => void;
};
function OneShape({ shape, stage, words, onAdded, onRemove }: OneProps) {
  const [read, setRead] = useState<Read>(NOTHING);
  useEffect(() => {
    let isNow = true;
    const open = async (): Promise<void> => {
      const next = await opened(shape.drawing);
      if (isNow) setRead(next);
    };
    void open();
    return () => {
      isNow = false;
    };
  }, [shape.drawing]);
  return (
    <li className={s['own']}>
      <RowButton
        size="s"
        truncate
        className={s['own-shape']}
        title={shape.name}
        icon={
          <span className={s['own-picture']}>
            {read.picture === '' ? null : <img src={read.picture} alt="" draggable={false} />}
          </span>
        }
        actions={
          <ToolButton
            size="s"
            icon={<TrashIcon />}
            label={words.removeShape(shape.name)}
            onClick={onRemove}
          />
        }
        disabled={read.things.length === 0}
        onPointerDown={(event: PressEvent) => dragIn(event, { stage, what: read.things, onAdded })}
        onClick={(event: ClickEvent) => {
          stage()?.commands.addToMiddle(read.things);
          onAdded(event);
        }}
      />
    </li>
  );
}

export type OwnShapesProps = {
  shapes: readonly OwnShape[];
  onChange: (shapes: readonly OwnShape[]) => void;
  stage: () => Stage | undefined;
  words: DiagramWords;
  /** The name of the library that is downloaded. */
  name: string;
  onAdded: OnAdded;
  /** The chosen file is no library. */
  onFailed: () => void;
};

/** Shapes that the reader kept: below the others, to be put on the page like them. */
export function OwnShapes(props: OwnShapesProps) {
  const { shapes, onChange, stage, words, name, onAdded, onFailed } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const latestRef = useRef({ shapes, onChange });
  useEffect(() => {
    latestRef.current = { shapes, onChange };
  });
  const change = (next: readonly OwnShape[]): void => {
    // The effect above comes a moment after the change is drawn
    latestRef.current.shapes = next;
    latestRef.current.onChange(next);
  };
  const keep = (): void => {
    const now = stage();
    const drawing = now?.commands.copied();
    if (now === undefined || drawing === undefined) return;
    const text = now.editor
      .chosen()
      .map((thing) => plain(thing.text).replaceAll('\n', ' ').trim())
      .find((one) => one !== '');
    change([...shapes, { name: text ?? words.ownShapeName(shapes.length + 1), drawing }]);
  };
  const open = async ([file]: readonly File[]): Promise<void> => {
    if (file === undefined) return;
    try {
      const more = await readLibrary(file);
      // Others may have been kept or removed while it was read
      change([...latestRef.current.shapes, ...more]);
    } catch {
      onFailed();
    }
  };
  const download = async (): Promise<void> => {
    await saveText(await writeLibrary(shapes), `${name}.xml`, 'application/xml');
  };
  return (
    <section className={s['owns']} aria-label={words.ownShapes}>
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.ownShapes}
        </Heading>
        <ToolButton
          icon={<PlusIcon />}
          label={words.keepShape}
          disabled={stage()?.editor.selection().length === 0}
          onClick={keep}
        />
        <Menu label={words.ownShapesMenu} icon={<EllipsisIcon />}>
          <MenuItem title={words.openLibrary} onClick={() => askFile(fileRef.current)} />
          {shapes.length === 0 ? null : (
            <MenuItem
              title={words.downloadLibrary}
              onClick={() => {
                void download();
              }}
            />
          )}
        </Menu>
      </div>
      {shapes.length === 0 ? (
        <p className={s['none']}>{words.noOwnShapes}</p>
      ) : (
        <ul className={s['own-list']}>
          {shapes.map((shape, at) => (
            <OneShape
              // Two may have the same name and drawing
              // eslint-disable-next-line react/no-array-index-key
              key={at}
              shape={shape}
              stage={stage}
              words={words}
              onAdded={onAdded}
              onRemove={() => change(shapes.filter((other) => other !== shape))}
            />
          ))}
        </ul>
      )}
      <FilePick
        inputRef={fileRef}
        accept=".xml,.drawio,.vssx,.vssm,.vsdx"
        onFiles={(files) => void open(files)}
      />
    </section>
  );
}
