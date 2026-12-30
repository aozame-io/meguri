/**
 * AI が使う道具を、1 つの JavaScript にする: `bun packages/cli/build.ts <フォルダ>`（`mise run build:cli`）。
 *
 * クラウドの環境では、何かを入れられるとは限らない。ファイルを 1 つ置けば動くように、PNG を描く WebAssembly も
 * 書体もアイコンも中に入れる。
 */
import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress } from 'node:zlib';

import subsetFont from 'subset-font';

import { buildPage } from '../page/build';
import { plainFont, type Font } from './src/fonts';
import { OWN_FONTS } from './src/packed';

const HERE = import.meta.dir;
const NAME = 'meguri.mjs';

/** 圧縮して文字にし、使うときに戻す（src/packed.ts） */
const packed = async (bytes: Uint8Array | string): Promise<string> => {
  const small = await promisify(brotliCompress)(bytes);
  return small.toString('base64');
};

const bytes = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
/**
 * 日本語の書体に残す字: パソコンで昔から使われている漢字すべて（Shift_JIS、JIS の第 1・第 2 水準と IBM の拡張）と記号。
 * 全部の字を入れると、道具が 4 MB 大きくなる。
 *
 * 英数字など、もう片方の書体にある字は抜く。Resvg は、足りない字が 1 つでもあると、全部の字を持つ書体に文ごと替える。
 * 「予約 API」の API だけが、となりの「API」と違う形になっていた。
 */
function japaneseLetters(latin: Font): string {
  const decoder = new TextDecoder('shift_jis');
  const pairs = bytes(0x81, 0xfc).flatMap((first) =>
    bytes(0x40, 0xfc).map((second) => decoder.decode(new Uint8Array([first, second]))),
  );
  const single = bytes(0xa1, 0xdf).map((byte) => decoder.decode(new Uint8Array([byte])));
  return [...new Set([...single, ...pairs].join(''))]
    .filter((letter) => letter !== '\uFFFD' && !latin.has(letter))
    .join('');
}
/** 書体を、使うときに戻す文字にする */
async function fonts(): Promise<string> {
  const letters = japaneseLetters(await plainFont());
  const all = Object.entries(OWN_FONTS).map(async ([name, files]) => {
    const texts = files.map(async (file) => {
      const whole = await Bun.file(await Bun.resolve(file, HERE)).bytes();
      if (name !== 'noto-sans-jp') return packed(whole);
      const options = { targetFormat: 'sfnt', noLayoutClosure: true } as const;
      return packed(await subsetFont(Buffer.from(whole), letters, options));
    });
    return [name, await Promise.all(texts)] as const;
  });
  return JSON.stringify(Object.fromEntries(await Promise.all(all)));
}

/** 束ねて配る、他の人のコードと絵のライセンス */
async function licenses(): Promise<string> {
  const aws = join(dirname(await Bun.resolve('@meguri-dev/aws-icons/package.json', HERE)), 'icons');
  const [credit, icons] = await Promise.all(
    ['README.md', 'LICENSE'].map((file) => Bun.file(join(aws, file)).text()),
  );
  const fontNotes = ['arimo', 'noto-sans-jp'].map(async (name) => {
    const home = dirname(await Bun.resolve(`@expo-google-fonts/${name}/package.json`, HERE));
    return `${name} (https://fonts.google.com)\n\n${await Bun.file(join(home, 'LICENSE_FONT')).text()}`;
  });
  return [
    '@resvg/resvg-wasm (https://github.com/thx/resvg-js), MPL-2.0: https://www.mozilla.org/MPL/2.0/',
    `aws-icons-for-plantuml (https://github.com/awslabs/aws-icons-for-plantuml)\n\n${credit ?? ''}\n\n${icons ?? ''}`,
    ...(await Promise.all(fontNotes)),
  ].join('\n\n');
}

export async function buildCli(outdir: string): Promise<string> {
  await rm(outdir, { recursive: true, force: true });
  const program = await Bun.resolve('@resvg/resvg-wasm/index_bg.wasm', HERE);
  const [resvg, page, icon, letters] = await Promise.all([
    Bun.file(program).bytes().then(packed),
    buildPage().then(packed),
    Bun.file(join(HERE, '../app/src/icons/icon.png')).bytes().then(packed),
    fonts(),
  ]);
  const built = await Bun.build({
    entrypoints: [join(HERE, 'src/main.ts')],
    target: 'node',
    format: 'esm',
    minify: { syntax: true, whitespace: true },
    define: {
      RESVG: JSON.stringify(resvg),
      ICON: JSON.stringify(icon),
      PAGE: JSON.stringify(page),
      FONTS: JSON.stringify(letters),
    },
  });
  const [script, ...others] = built.outputs;
  if (!built.success || script === undefined || others.length > 0)
    throw new Error('the tool was not built as one file');
  const file = join(outdir, NAME);
  const text = await script.text();
  await Promise.all([
    Bun.write(file, `#!/usr/bin/env node\n${text}`),
    Bun.write(join(outdir, 'licenses.txt'), await licenses()),
  ]);
  return file;
}

if (import.meta.main) {
  const outdir = process.argv[2];
  if (outdir === undefined) throw new Error('usage: bun packages/cli/build.ts <folder>');
  await buildCli(outdir);
}
