/** The keyboard on the drawing. */
import type { Point } from '../canvas/geometry';
import { blendingKey } from './blending';
import { isOnBoards } from './boards';
import type { Commands } from './commands';
import { isComposing } from './composing';
import { croppingKey } from './cropping';
import { isJustNamed } from './drafts';
import type { Editor } from './editor';
import type { ToolName } from './editorState';
import type { Side } from './edits';
import type { AlignTo, Axis } from './lineUp';
import { nudgeOf } from './nudges';
import type { Pen } from './pen';
import { piecingKey } from './pieces';
import { shapingKey } from './shapingHands';

const ARROWS: Readonly<Record<string, Point & { side: Side }>> = {
  ArrowUp: { x: 0, y: -1, side: 'n' },
  ArrowRight: { x: 1, y: 0, side: 'e' },
  ArrowDown: { x: 0, y: 1, side: 's' },
  ArrowLeft: { x: -1, y: 0, side: 'w' },
};
/** An arrow key moves the sheet by so many pixels while nothing is chosen. */
const SCROLL = 60;

export type KeyOptions = {
  pen: Pen;
  editor: Editor;
  commands: Commands;
  /** Takes back a drag; `false` when there is none. */
  cancel: () => boolean;
  /** Ctrl+S. Left out, the key is the browser's. */
  save: (() => void) | undefined;
  /** Ctrl+F. */
  search: (() => void) | undefined;
  /** Whether only the steps of the app are drawn: then no tool is taken by a key. */
  isLimited?: (() => boolean) | undefined;
  /** Whether only the tables of a database are drawn. */
  isOfTables: () => boolean;
  /** Whether Tab only goes through the drawing to what follows it. */
  isPassing?: (() => boolean) | undefined;
};

/** What is left there: nothing gives a table another size or look, and no letter begins to type. */
function isForTables({ ctrlKey, metaKey, altKey, shiftKey, key }: KeyboardEvent): boolean {
  if (ctrlKey || metaKey)
    return !altKey && /^[-+=;_0adfsyz\\¥]$/iu.test(key) && (!shiftKey || !/[bfuy]/iu.test(key));
  if (altKey) return shiftKey && key in ARROWS;
  return key.length > 1 || (shiftKey && !/^\p{L}$/u.test(key));
}

/** With Ctrl an arrow key moves the right or the lower edge. */
function growing(editor: Editor, commands: Commands, event: KeyboardEvent): boolean {
  const way = ARROWS[event.key];
  if (way === undefined || event.altKey || editor.state().fixed) return false;
  if (editor.selection().length === 0) return false;
  const step = nudgeOf(editor, event.shiftKey);
  commands.growBy({ x: way.x * step, y: way.y * step });
  return true;
}
/** Ctrl with plus, minus and zero, as the browser has it for the page. Of a drawing that is only read it stays that. */
function zooming({ editor, commands }: KeyOptions, { key }: KeyboardEvent): boolean {
  if (editor.state().fixed) return false;
  if (key === '+' || key === '=' || key === ';') commands.zoomBy(1);
  else if (key === '-' || key === '_') commands.zoomBy(-1);
  else if (key === '0') commands.zoomTo(1);
  else return false;
  return true;
}

function arrow({ editor, commands }: KeyOptions, event: KeyboardEvent): boolean {
  const way = ARROWS[event.key];
  if (way === undefined) return false;
  if (event.ctrlKey || event.metaKey) return growing(editor, commands, event);
  const { view, fixed } = editor.state();
  if (editor.selection().length === 0 || fixed) {
    editor.set({
      view: {
        ...view,
        x: view.x + (way.x * SCROLL) / view.scale,
        y: view.y + (way.y * SCROLL) / view.scale,
      },
    });
    return true;
  }
  if (event.altKey) {
    if (event.shiftKey) commands.continue(way.side);
    else commands.reach(way.side);
    return true;
  }
  if (commands.stepInTable(way)) return true;
  const step = nudgeOf(editor, event.shiftKey);
  commands.nudge({ x: way.x * step, y: way.y * step });
  return true;
}

function withCtrl(options: KeyOptions, event: KeyboardEvent): boolean {
  const { editor, commands, save, search } = options;
  const key = event.key.toLowerCase();
  if (event.altKey) {
    // With Alt a Mac writes another letter, so it is the place of the key that counts
    if (event.code === 'KeyA' && commands.hasMatching()) commands.selectMatching();
    else if (event.code === 'KeyK' && commands.canMakeComponent()) commands.makeComponent();
    else if (event.code === 'KeyC' && editor.selection().length > 0) commands.copyLook();
    else if (event.code === 'KeyV' && commands.hasLook()) commands.pasteLook();
    else if (event.code === 'KeyB' && commands.component() !== undefined) commands.detach();
    else return false;
    return true;
  }
  if (zooming(options, event)) return true;
  if (key === 'z') {
    if (event.shiftKey) editor.redo();
    else editor.undo();
    return true;
  }
  if (event.shiftKey) {
    if (key === 'f') commands.arrange('front');
    else if (key === 'b') commands.arrange('back');
    else if (key === 'u') commands.ungroup();
    else if (key === 'y' && commands.canFitText()) commands.fitText();
    else if (key === 'a') commands.selectOthers();
    else return false;
    return true;
  }
  if (key === 'y') editor.redo();
  else if (key === 'a') commands.selectAll();
  else if (key === 'd') commands.duplicate();
  else if (key === 'g') commands.group();
  else if (key === 'l') commands.lock();
  else if (key === ']') commands.arrange('forward');
  else if (key === '[') commands.arrange('backward');
  // On a Japanese keyboard the same key writes a yen sign
  else if (key === '\\' || key === '¥') editor.set({ bare: !editor.state().bare });
  else if (key === 'f' && search !== undefined) search();
  else if (key === 'r' && !editor.state().fixed && editor.selection().length > 0)
    commands.turnQuarter();
  else if (key === 's' && save !== undefined) save();
  else return false;
  return true;
}

function single(options: KeyOptions, event: KeyboardEvent): boolean {
  const { editor, commands, cancel } = options;
  const [only, second] = editor.selection();
  switch (event.key) {
    case 'Escape': {
      if (cancel()) return true;
      if (editor.state().tool !== 'select') editor.set({ tool: 'select' });
      else if (only === undefined) return false;
      else editor.select([]);
      return true;
    }
    case 'Delete':
    case 'Backspace': {
      commands.remove();
      return true;
    }
    case 'Tab': {
      // Goes through the things once one is chosen, and after the last one on to what follows the drawing
      return only !== undefined && commands.step(event.shiftKey ? -1 : 1);
    }
    case 'A': {
      if (!event.shiftKey || !commands.canStack()) return false;
      commands.stack();
      return true;
    }
    case 'Enter':
    case 'F2': {
      if (only === undefined) return commands.step(1);
      if (event.key === 'Enter' && event.shiftKey && commands.hasHome()) {
        commands.chooseHome();
        return true;
      }
      if (second !== undefined) return true;
      if (editor.state().fixed) commands.follow(only);
      else if (event.key === 'Enter' && commands.madeBy() !== undefined) commands.showPieces();
      else if (event.key === 'Enter' && commands.shapedBy() === 'points') commands.shape();
      else commands.type(only);
      return true;
    }
    default: {
      return false;
    }
  }
}

/** By the place of the key, as with Alt a Mac writes another letter. */
const ALIGNS: Readonly<Record<string, AlignTo>> = {
  KeyA: 'left',
  KeyH: 'center',
  KeyD: 'right',
  KeyW: 'top',
  KeyV: 'middle',
  KeyS: 'bottom',
};
const SPREADS: Readonly<Record<string, Axis>> = { KeyH: 'x', KeyV: 'y' };
/** With Alt the letters around A line the chosen shapes up, and with Shift they leave the same gaps. */
function lineUp({ editor, commands }: KeyOptions, { code, shiftKey }: KeyboardEvent): boolean {
  if (editor.state().fixed || (commands.inRow() < 2 && !commands.hasFrame())) return false;
  const [to, axis] = [ALIGNS[code], SPREADS[code]];
  if (shiftKey && axis !== undefined) commands.spread(axis);
  else if (!shiftKey && to !== undefined) commands.align(to);
  else return false;
  return true;
}

const TOOLS: Readonly<Record<string, ToolName>> = {
  v: 'select',
  h: 'hand',
  l: 'line',
  p: 'pen',
  t: 'text',
  r: 'rectangle',
  o: 'ellipse',
  f: 'frame',
  q: 'lasso',
};
const WITH_SHIFT: Readonly<Record<string, ToolName>> = { p: 'freehand', e: 'eraser', b: 'bucket' };
/** A letter takes a tool while nothing is chosen, and in a screen. Else it begins to type. */
export function takeTool(
  { editor, isLimited }: KeyOptions,
  { key, shiftKey }: KeyboardEvent,
): boolean {
  const tool = (shiftKey ? WITH_SHIFT : TOOLS)[key.toLowerCase()];
  if (tool === undefined || (editor.selection().length > 0 && !isOnBoards(editor))) return false;
  if (editor.state().fixed || isLimited?.() === true) return false;
  editor.set({ tool });
  return true;
}

/** In a mind map the keys are for its branches: Tab and Enter let it grow, and the arrows go through it. */
function mindKey({ editor, commands, isPassing }: KeyOptions, event: KeyboardEvent): boolean {
  const { key, shiftKey } = event;
  if (event.altKey || editor.state().fixed || commands.mind() === undefined) return false;
  if (event.ctrlKey || event.metaKey) return key === '.' && commands.foldBranch();
  if (key === 'Tab' && isPassing?.() === true) return false;
  if (key === 'Tab') return shiftKey ? commands.chooseTrunk() : commands.branchOut('child');
  if (shiftKey) return false;
  if (key === 'Enter') return commands.branchOut('sibling');
  const way = ARROWS[key];
  return way !== undefined && commands.stepInMind(way);
}

/** With Alt, Enter lets a tree grow: one more under the chosen shape, or with Shift beside it. */
function branch({ editor, commands }: KeyOptions, { key, shiftKey }: KeyboardEvent): boolean {
  if (key !== 'Enter' || editor.state().fixed || editor.selection().length === 0) return false;
  if (shiftKey) commands.addSibling();
  else commands.addChild();
  return true;
}

/** Does what the key says. `true` when it was one of ours, which the browser then leaves alone. */
export function pressKey(options: KeyOptions, event: KeyboardEvent): boolean {
  const { editor, commands, pen } = options;
  if (isComposing(event) || (options.isOfTables() && !isForTables(event))) return false;
  if (isJustNamed(editor, event)) {
    commands.addChild();
    return true;
  }
  if (pen.key(event) || shapingKey(editor, commands, event)) return true;
  if (piecingKey(editor, commands, event)) return true;
  if (blendingKey(editor, event)) return true;
  if (croppingKey(editor, commands, event)) return true;
  if (mindKey(options, event) || arrow(options, event)) return true;
  if (event.ctrlKey || event.metaKey) return withCtrl(options, event);
  if (event.altKey) return branch(options, event) || lineUp(options, event);
  if (event.shiftKey && (event.code === 'Digit1' || event.code === 'Digit2')) {
    const chosen = editor.selection();
    commands.fit(event.code === 'Digit2' && chosen.length > 0 ? chosen : undefined);
    return true;
  }
  if (event.shiftKey && event.key === 'R' && editor.selection().length === 0) {
    if (!editor.state().fixed) commands.showRulers(!commands.hasRulers());
    return true;
  }
  if (event.shiftKey && event.key === 'O' && editor.selection().length === 0) {
    const { seenAs } = editor.state();
    editor.set({ seenAs: seenAs === 'outlines' ? undefined : 'outlines' });
    return true;
  }
  if (single(options, event) || takeTool(options, event)) return true;
  // In a screen a letter is never a text, as some of them take a tool there
  if (/^[!-~]$/u.test(event.key) && isOnBoards(editor)) return true;
  const [only, second] = editor.selection();
  // A letter begins to type the text of the chosen thing. It lands in the field, which has the focus by then
  if (event.key.length === 1 && event.key !== ' ' && only !== undefined && second === undefined)
    commands.type(only);
  return false;
}
