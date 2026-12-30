/**
 * Puts HarfBuzz, which cuts fonts down to the letters of a drawing, as text into `packages/core/src/cutting`: `bun
 * scripts/fontCutter.ts` (`mise run build:cutter`). To be run after `harfbuzzjs` got another version; a test compares the two.
 */
import { join } from 'node:path';

const CORE = join(import.meta.dir, '../packages/core');
const program = await Bun.resolve('harfbuzzjs/dist/harfbuzz-subset.wasm', CORE);
const packed = Bun.file(program).stream().pipeThrough(new CompressionStream('gzip'));
const bytes = await new Response(packed).bytes();
await Bun.write(
  join(CORE, 'src/cutting/harfbuzz.ts'),
  `/** Made by \`mise run build:cutter\` from the package \`harfbuzzjs\`, packed with gzip. Not to be edited. */
export const HARFBUZZ =
  '${Buffer.from(bytes).toString('base64')}';
`,
);
