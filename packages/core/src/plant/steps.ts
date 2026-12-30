/** The steps of an activity diagram of PlantUML: `:do this;`. */
import type { SketchNode } from '../written/sketch';
import { BLACK } from '../written/states';

/** How the end of a step says what it is. */
export const STEPS: Readonly<Record<string, Partial<SketchNode>>> = {
  '|': { shape: 'process' },
  '<': { shape: 'step', flipped: true },
  '>': { shape: 'step' },
  '/': { shape: 'parallelogram' },
  '\\': { shape: 'parallelogram', flipped: true },
  ']': { shape: 'rectangle' },
  '}': { shape: 'document' },
};
/** A step of several lines, put into the first of them. */
export const inOne = (text: string): string =>
  text.replaceAll(
    /^(?<head>[^\S\n]*(?:backward[^\S\n]*|repeat[^\S\n]*|#[^\s:]+[^\S\n]*)?:)(?<said>[^\n]*?(?:\n[^\n]*?)*?[;|<>/\\\]}])[^\S\n]*$/gmu,
    (_, head: string, said: string) => {
      const lines = said.split('\n').map((line) => line.trim());
      return head + lines.join(String.raw`\n`) + '\n'.repeat(Math.max(0, lines.length - 1));
    },
  );
export const STEP = String.raw`(?:(?<color>#[^\s:]+) ?)?:(?<said>.*?)(?<sign>[|<>/\\\]}]|;)?(?: ?<<\w+>>)?`;

/** Where the next step goes on from, with what the line there says. */
export type Tip = { readonly from: string; readonly label: string };
export type Block = {
  readonly kind: 'if' | 'while' | 'repeat' | 'fork' | 'switch';
  /** The question or the bar that it is about. A `repeat` begins with whatever comes first. */
  at: string | undefined;
  /** What goes on after it: the ends of the ways that are told, and those that break out of a loop. */
  done: Tip[];
  hasElse: boolean;
  back?: string;
};

export const DOT = { width: 24, height: 24 };
export const BAR: Partial<SketchNode> = {
  shape: 'rectangle',
  size: { width: 120, height: 8 },
  look: BLACK,
};
