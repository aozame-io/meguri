/** The steps of an activity diagram of PlantUML: `:do this;`. */
import type { SketchNode } from '../written/sketch';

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
