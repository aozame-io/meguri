/** What `stage.css` says of the frames, the handles and the grid. Read when the app is built, and put into it. */
import { rulesIn, type Rule } from '@meguri-dev/layer/rules';

export async function stageRules(): Promise<Rule[]> {
  return rulesIn(await Bun.file(new URL(import.meta.resolve('@meguri-dev/core/stage.css'))).text());
}
