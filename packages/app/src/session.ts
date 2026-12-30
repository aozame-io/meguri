/**
 * The drawing that is open. The app keeps it by itself (shelf.ts), and a file it belongs to is only written by “Save”. The
 * window around the editor (app.tsx) shows its state.
 */
import { newDiagram, readDiagram, type Diagram } from 'meguri/preact';

import {
  allowed,
  changedElsewhere,
  download,
  pickFile,
  pickPlace,
  readHandle,
  writeHandle,
  type OpenedFile,
  type Place,
} from './disk';
import { failureOf } from './failure';
import { formOf, readAs, sameForm, savedName, textFor } from './format';
import { readLink } from './link';
import { pastOf } from './past';
import type { FileHandle } from './platform';
import { stateOf, type Session, type State } from './sessionState';
import { entryOf, type Entry, type Shelf } from './shelf';
import { createSlot } from './slot';
import type { Words } from './words';

const isNamed = (error: unknown, ...names: readonly string[]): boolean =>
  error instanceof DOMException && names.includes(error.name);
/** A window that chooses a file only opens right after a press. Saving may have taken too long, or a window of its own. */
const mayAsk = (): boolean => !('userActivation' in navigator) || navigator.userActivation.isActive;

export function createSession(words: Words, shelf?: Shelf): Session {
  let onState: ((next: State) => void) | undefined;
  let now = newDiagram(words.page);
  /** The drawing as it is where it belongs: in its file or in the app. An undo that comes back to it brings the same one. */
  let saved = now;
  let place: Place | undefined;
  let saving = false;
  const slot = shelf && createSlot(shelf, words.untitled);
  let state = stateOf(now, shelf === undefined ? false : undefined);

  const set = (next: Partial<State>): void => {
    state = { ...state, ...next, edited: now !== saved, inFile: place !== undefined };
    state = { ...state, current: slot?.isUsed() === true && !state.atList ? slot.id() : undefined };
    onState?.(state);
  };
  const refresh = async (): Promise<void> => {
    if (shelf !== undefined) set({ entries: await shelf.list() });
  };

  let later: ReturnType<typeof setTimeout> | undefined;
  /** `true` when nothing would be lost now. */
  const keep = async (isLeft = true): Promise<boolean> => {
    clearTimeout(later);
    if (slot?.isUsed() !== true) return now === saved;
    const [own, diagram, at] = [slot.id(), now, place];
    const unsaved = at !== undefined && diagram !== saved;
    const isKept = await slot.write({ diagram, name: state.name, place: at, unsaved }, isLeft);
    // Another drawing may be open by now, or this one may have got a file
    if (own !== slot.id() || at !== place) return isKept;
    if (isKept && at === undefined) saved = diagram;
    set({ kept: isKept });
    return isKept;
  };
  const show = (diagram: Diagram, next: Partial<State>, from?: Place): void => {
    clearTimeout(later);
    now = diagram;
    saved = diagram;
    place = from;
    const kept = shelf === undefined ? false : undefined;
    const plain = { name: undefined, kept, fromLink: false, question: undefined };
    const seen = { atList: false, atHistory: false, failed: undefined };
    set({ opened: diagram, ...plain, ...seen, ...next });
  };
  /** Does it at once when all of this drawing is kept, or after a yes when there is something to lose. */
  const leaving = async (go: () => void): Promise<void> => {
    if (slot?.isUsed() === true && !state.atList && (await keep())) go();
    else if (state.edited) {
      const instead = async (): Promise<void> => {
        await save();
        if (!state.edited && state.question === undefined) go();
      };
      set({ question: { kind: 'discard', yes: go, instead: () => void instead() } });
    } else go();
  };

  const showFile = async (file: OpenedFile, known: Entry | undefined): Promise<void> => {
    const diagram = await readDiagram(file.file, { name: file.name });
    const at = formOf(file.name) === undefined ? undefined : file.place;
    const own = { id: known?.id ?? crypto.randomUUID(), picture: known?.picture };
    const letGo = await slot?.hold(own.id);
    if (slot !== undefined && letGo === undefined) {
      set({ failed: 'elsewhere' });
      return;
    }
    const name = file.name === '' ? undefined : file.name;
    const first = { diagram, name, time: file.file.lastModified };
    slot?.take({ ...own, letGo, first, isCopy: at === undefined });
    show(diagram, { name, fromLink: file.fromLink === true }, at);
    // One that is only a copy, or a picture, comes into the list with its first change
    if (at !== undefined) await keep();
  };
  /** What the app has of it: a drawing of its own, or the changes to a file that were not saved. */
  const showKept = async (entry: Entry): Promise<void> => {
    const held = await slot?.hold(entry.id);
    if (held === undefined) {
      set({ failed: 'elsewhere' });
      return;
    }
    try {
      const text = await shelf?.read(entry.id);
      const diagram = await readDiagram(text ?? '', readAs(entry.name));
      const first = { diagram, name: entry.name, time: entry.used };
      slot?.take({ id: entry.id, letGo: held, picture: entry.picture, first });
      show(diagram, { name: entry.name, kept: true }, entry.place);
      if (entry.unsaved) saved = newDiagram(words.page);
      set({});
    } catch (error) {
      held();
      set({ failed: failureOf(error) });
    }
  };
  const openFrom = async (choose: () => Promise<OpenedFile | undefined>): Promise<void> => {
    try {
      const file = await choose();
      if (file === undefined) return;
      const entries = (await shelf?.list()) ?? [];
      const known = file.place && (await entryOf(entries, file.place.handle));
      const go = async (): Promise<void> => {
        try {
          await showFile(file, known);
        } catch (error) {
          set({ failed: failureOf(error) });
        }
      };
      if (known?.unsaved === true) {
        const instead = (): void => void showKept(known);
        set({ question: { kind: 'leftover', yes: () => void go(), instead } });
      } else await go();
    } catch (error) {
      set({ failed: failureOf(error) });
    }
  };
  /** From the list. The file itself is read when the app has nothing more than that. */
  const openEntry = async (entry: Entry): Promise<void> => {
    const { place: at, unsaved } = entry;
    if (at === undefined || unsaved) {
      await showKept(entry);
      return;
    }
    await openFrom(async () => {
      try {
        // After a new start the browser asks the reader again
        return (await allowed(at.handle)) ? await readHandle(at.handle) : undefined;
      } catch (error) {
        if (!isNamed(error, 'NotFoundError')) throw error;
        await shelf?.drop(entry.id);
        await refresh();
        set({ failed: 'gone' });
        return undefined;
      }
    });
  };
  const blank = (): void => {
    slot?.take();
    show(newDiagram(words.page), {});
  };

  /** One at a time: a second Ctrl+S waits for nothing, and the drawing stays marked as edited. */
  const writing = async (work: () => Promise<void>): Promise<void> => {
    if (saving) return;
    saving = true;
    try {
      await work();
    } catch {
      set({ failed: 'notSaved' });
    } finally {
      saving = false;
    }
  };
  const writeTo = async (handle: FileHandle): Promise<void> => {
    const diagram = now;
    place = await writeHandle(handle, textFor(handle.name, diagram));
    saved = diagram;
    slot?.use();
    set({ name: handle.name, failed: undefined });
    await keep();
    // It takes the place of what was in that file
    const others = ((await shelf?.list()) ?? []).filter((one) => one.id !== slot?.id());
    const other = await entryOf(others, handle);
    if (other !== undefined) await shelf?.drop(other.id);
  };
  const saveAs = (): Promise<void> =>
    writing(async () => {
      const name = savedName(state.name ?? words.untitled, now);
      const handle = await pickPlace(name, words.files);
      if (handle === undefined) return;
      if (handle !== 'none') {
        await writeTo(handle);
        return;
      }
      const diagram = now;
      if (!(await download(name, textFor(name, diagram)))) return;
      saved = diagram;
      set({ name, failed: undefined });
      await keep();
    });

  function save(): Promise<void> {
    const at = place;
    if (at === undefined) return saveAs();
    return writing(async () => {
      // Without it nobody can see whether the file was changed
      if (!(await allowed(at.handle))) throw new DOMException('not allowed', 'NotAllowedError');
      if (await changedElsewhere(at)) {
        const yes = (): void => void writing(() => writeTo(at.handle));
        set({ question: { kind: 'overwrite', yes } });
      } else await writeTo(at.handle);
    });
  }

  return {
    state: () => state,
    watch(listener) {
      onState = listener;
    },
    edit(diagram) {
      now = diagram;
      if (now !== saved) slot?.use();
      if (state.edited !== (now !== saved)) set({});
      if (slot?.isUsed() !== true) return;
      clearTimeout(later);
      later = setTimeout(() => void keep(false), slot.pause());
    },
    create: () => void leaving(blank),
    open: () =>
      void leaving(() => {
        if (mayAsk()) void openFrom(() => pickFile(words.files));
      }),
    resume(wanted, view) {
      const entry = state.entries.find((one) => one.id === wanted);
      if (entry === undefined) return;
      const go = async (): Promise<void> => {
        await openEntry(entry);
        if (view === 'history' && state.current === wanted) set({ atHistory: true });
      };
      void leaving(() => void go());
    },
    showHistory: (atHistory) => set({ atHistory }),
    ...pastOf(shelf?.history, slot, {
      current: () => ({ diagram: now, name: state.name ?? words.untitled }),
      async put(diagram) {
        now = diagram;
        slot?.use();
        set({ opened: diagram, atHistory: false });
        await keep();
      },
    }),
    launch: (handle) => void leaving(() => void openFrom(() => readHandle(handle))),
    follow: (hash) => void leaving(() => void openFrom(() => readLink(hash))),
    saveAs,
    save,
    rename(name) {
      if (place !== undefined) return;
      slot?.use();
      set({ name: name.trim() === '' ? undefined : sameForm(state.name, name.trim()) });
      void keep();
    },
    list: () =>
      void leaving(() => {
        blank();
        set({ atList: true });
        void refresh();
      }),
    refresh,
    answer(yes) {
      const { question } = state;
      if (question === undefined) return;
      set({ question: undefined });
      if (yes) question.yes();
    },
    instead() {
      const { question } = state;
      set({ question: undefined });
      question?.instead?.();
    },
    keep: () => keep(),
    async start(wanted, asked) {
      await refresh();
      const last = asked === 'last' ? state.entries[0] : undefined;
      const entry = state.entries.find((one) => one.id === wanted) ?? last;
      if (entry !== undefined) await openEntry(entry);
      if (slot?.isUsed() === true || state.entries.length === 0) return;
      set({ atList: true, failed: undefined });
    },
    say: (failed) => set({ failed }),
    dismiss: () => set({ failed: undefined }),
  };
}
