/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Diagram, Kit, Stage } from '@meguri-dev/core';
import {
  componentsOf,
  hasStyles,
  isBareKit,
  kitFrom,
  type KitState,
} from '@meguri-dev/core/internal';

import { FolderOpenIcon, PlusIcon, SyncIcon, TrashIcon } from '#icons';
import { useRef } from '#jsx';
import { ToolButton } from '#najimu-ui';

import { ComponentItems } from './componentList';
import { OPENED, openedFile, type Failure } from './downloads';
import { filesOf, type FieldEvent, type OnAdded } from './events';
import { askFile } from './save';
import type { DiagramWords } from './words';

import s from './palette.module.css';

/** The kit in a file. A file that was opened before is known by its pages, whatever it is called now. */
async function kitIn(file: File, taken: readonly Kit[]): Promise<Kit | Failure> {
  const diagram = await openedFile(file);
  if (typeof diagram === 'string') return diagram;
  const pages = diagram.pages.map((page) => page.id);
  const known = taken.find((kit) => pages.some((id) => id === kit.id));
  const name = known?.name ?? file.name.replace(/(?:\.flow)?\.[^.]+$/u, '');
  const kit = kitFrom({ id: known?.id ?? pages[0] ?? name, name, diagram });
  return isBareKit(kit) ? 'bareKit' : kit;
}

type OneProps = { state: KitState; stage: Stage; words: DiagramWords; onAdded: OnAdded };
function OneKit({ state, stage, words, onAdded }: OneProps) {
  const { kit, isTaken, newer } = state;
  const { id, name, page, styles } = kit;
  const { commands } = stage;
  const diagram: Diagram = { pages: [page], kept: undefined };
  return (
    <section aria-label={name}>
      <div className={s['head']}>
        <h4 className={s['kit-name']}>{name}</h4>
        {newer === undefined ? null : (
          <ToolButton
            icon={<SyncIcon />}
            label={words.updateKit(name)}
            onClick={() => commands.takeKit(newer)}
          />
        )}
        {isTaken || !hasStyles(styles) ? null : (
          <ToolButton
            icon={<PlusIcon />}
            label={words.takeKitStyles(name)}
            onClick={() => commands.takeKit(kit)}
          />
        )}
        {isTaken ? (
          <ToolButton
            icon={<TrashIcon />}
            label={words.removeKit(name)}
            onClick={() => commands.removeKit(id)}
          />
        ) : null}
      </div>
      {componentsOf(diagram).length === 0 ? (
        <p className={s['none']}>{words.onlyStyles}</p>
      ) : (
        <ComponentItems diagram={diagram} stage={stage} words={words} onAdded={onAdded} />
      )}
    </section>
  );
}

export type KitListProps = {
  stage: Stage;
  words: DiagramWords;
  /** Those of the app. */
  offered: readonly Kit[];
  onAdded: OnAdded;
  onFailed: (what: Failure | undefined) => void;
};
/** Components of other drawings, to put copies of them on the page. */
export function KitList({ stage, words, offered, onAdded, onFailed }: KitListProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const kits = stage.commands.kits(offered);
  const open = async ([file]: readonly File[]): Promise<void> => {
    if (file === undefined) return;
    const kit = await kitIn(file, stage.editor.diagram().kits ?? []);
    onFailed(typeof kit === 'string' ? kit : undefined);
    if (typeof kit !== 'string') stage.commands.takeKit(kit);
  };
  return (
    <section className={s['owns']} aria-label={words.kits}>
      <div className={s['head']}>
        <h3 className={s['title']}>{words.kits}</h3>
        <ToolButton
          icon={<FolderOpenIcon />}
          label={words.openKit}
          onClick={() => askFile(fileRef.current)}
        />
      </div>
      {kits.length === 0 ? <p className={s['none']}>{words.noKits}</p> : null}
      {kits.map((state) => (
        <OneKit key={state.kit.id} state={state} stage={stage} words={words} onAdded={onAdded} />
      ))}
      <input
        ref={fileRef}
        type="file"
        accept={OPENED}
        hidden
        onChange={(event: FieldEvent) => {
          void open(filesOf(event));
        }}
      />
    </section>
  );
}
