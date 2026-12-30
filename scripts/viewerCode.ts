/**
 * Packs the script of the HTML files that show a drawing into `packages/core/src/viewer/code.ts`: `bun
 * scripts/viewerCode.ts` (`mise run build:viewer`). To be run after a change in `viewer/`; a test compares the two.
 */
import { join } from 'node:path';

const VIEWER = join(import.meta.dir, '../packages/core/src/viewer');

export async function viewerCode(): Promise<string> {
  const built = await Bun.build({
    entrypoints: [join(VIEWER, 'main.ts')],
    target: 'browser',
    format: 'iife',
    minify: true,
  });
  const [script] = built.outputs;
  if (!built.success || script === undefined) throw new Error('the viewer was not built');
  const text = await script.text();
  const code = text.trim();
  if (/<\/script|<!--/iu.test(code)) throw new Error('the script would end the page that it is in');
  const hash = new Bun.CryptoHasher('sha256').update(code).digest('base64');
  return `/** Made by \`mise run build:viewer\` from main.ts. Not to be edited. */
export const VIEWER =
  ${JSON.stringify(code)};
/** Lets a page run this script, and no other. */
export const VIEWER_HASH = 'sha256-${hash}';
`;
}

if (import.meta.main) await Bun.write(join(VIEWER, 'code.ts'), await viewerCode());
