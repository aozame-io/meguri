/** How a run is told to the eye. */
import { progressOf, waitsFor } from './flow';
import type { Run } from './store';
import { say } from './words';

export const RETURNED = say('Sent back', '差し戻し');
export const DONE = say('Done', '完了');
export const STUCK = say('Could not be saved', '保存できていない');
/** The first text in it. */
export const nameOf = ({ said }: Run): string =>
  said.find(({ value }) => value.trim() !== '')?.text ?? say('Empty', '（空）');

/** How it stands, for the lanes too. */
export function stateOf(run: Run): string {
  if (run.isReturned) return RETURNED;
  const who = waitsFor(run);
  if (who !== undefined) return say(`Waits for ${who}`, `${who}の承認待ち`);
  return progressOf(run).at === undefined ? DONE : STUCK;
}
export function toneOf(run: Run): 'success' | 'danger' | 'warning' {
  if (stateOf(run) === DONE) return 'success';
  return waitsFor(run) === undefined ? 'danger' : 'warning';
}

/** Which boards there are to choose from. */
export const WHICH = [
  ['', say('Those with a button for a flow', '申請書（フローを始めるボタンがあるボード）')],
  ['all', say('All', 'すべてのボード')],
] as const;

/** Which of the runs a board shows. */
export const WHOSE = [
  ['', say('All', 'すべて')],
  ['waiting', say('Waits for who uses the app', 'いま使っている人の判定待ち')],
  ['mine', say('Begun by who uses the app', 'いま使っている人が送信したもの')],
] as const;
