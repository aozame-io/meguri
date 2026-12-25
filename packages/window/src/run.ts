/**
 * Runs a program in the window that began it: the window gives its own path and the language of the system as the first two
 * arguments, and what it tells comes line by line.
 */
import { createLetters, type Widths } from './letters';
import type { Rule, Told } from './talk';
import { createWindow, type Window } from './window';

export type RunOptions = {
  rules?: readonly Rule[];
  begin: (window: Window, language: string) => void;
};

export async function runInWindow({ rules = [], begin }: RunOptions): Promise<void> {
  const [host = '', language = 'en'] = process.argv.slice(2);
  let isWaiting = false;
  const say = (isAnswer: boolean): void => {
    const all = window.asked();
    if (isAnswer || all.length > 0)
      process.stdout.write(`${JSON.stringify(isAnswer ? [...all, ['done']] : all)}\n`);
  };
  const window = createWindow({
    rules,
    widthOf: createLetters((face) => {
      // oxlint-disable-next-line node/no-sync -- 描く側は、文字の幅をその場で聞く。1 つの書体に 1 回だけ
      const { stdout, success } = Bun.spawnSync([
        host,
        '--letters',
        JSON.stringify(face),
        language,
      ]);
      // Without an answer every letter is as wide as half its size: the text can still be read
      if (!success) return { missing: 0.5, runs: [] };
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 同じ版の窓が書いた 1 行
      return JSON.parse(stdout.toString()) as Widths;
    }),
    onWork() {
      if (isWaiting) return;
      isWaiting = true;
      setImmediate(() => {
        isWaiting = false;
        say(false);
      });
    },
  });
  begin(window, language);
  for await (const line of console) {
    // The window has ended, and did not say so
    if (line === '') return;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 同じ版の窓が書いた 1 行
    window.tell(JSON.parse(line) as Told);
    say(true);
  }
}
