/**
 * アプリを静的なファイルにする: `bun packages/app/build.ts <フォルダ>`（`mise run build:app`）。
 *
 * どのフォルダに置いても動くように、どのパスも相対で書く。アイコン、manifest、オフラインで開くためのサービスワーカーは
 * okeru が作る。中身が変わると、インストール済みのアプリが次に開いたときに新しくなる。
 */
import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { finish } from '@okeru/pwa/finish';

import { LANGUAGES } from '../meguri/src/languages';
import { wordFiles } from '../meguri/wordFiles';
import { manifest } from './manifest';

/** このファイルと、これを動かす前に要るファイル。`import()` で後から読むものは入らない */
export async function neededBy(
  dir: string,
  file: string,
  known: ReadonlySet<string> = new Set(),
): Promise<ReadonlySet<string>> {
  if (known.has(file)) return known;
  const code = await Bun.file(join(dir, file)).text();
  const next = Array.from(
    code.matchAll(/(?:\bfrom|\bimport)\s*"\.\/(?<path>part-[^"]+\.js)"/gu),
    ({ groups }) => groups?.['path'] ?? '',
  );
  return next.reduce<Promise<ReadonlySet<string>>>(
    async (before, one) => neededBy(dir, one, await before),
    Promise.resolve(new Set([...known, file])),
  );
}

const SRC = join(import.meta.dir, 'src');

async function bundle(config: Bun.BuildConfig): Promise<Bun.BuildArtifact[]> {
  const built = await Bun.build({ target: 'browser', minify: true, ...config });
  if (!built.success) throw new Error('the app was not built');
  return built.outputs;
}

/** `from` から名前で読むパッケージの置き場所。リポジトリの中の位置には頼らない。 */
const folderOf = async (name: string, from: string): Promise<string> =>
  dirname(await Bun.resolve(`${name}/package.json`, from));

/** 束ねて配る、他の人のコードのライセンス。Preact（MIT）、MathJax と、その化学式の読み取り（どちらも Apache-2.0）、
 * GPU で描くプログラムに入っている Rust の部品（MIT など）、フォントを絞る HarfBuzz（Old MIT）、AWS のアイコン（CC BY-ND 2.0）、PDF を描く PDF.js（Apache-2.0）、コードに色を付ける highlight.js（BSD-3-Clause）。 */
async function licenses(): Promise<string> {
  const mathjax = await Bun.resolve('mathjax-full/LICENSE', import.meta.dir);
  const parser = await Bun.resolve('mhchemparser/LICENSE.txt', dirname(mathjax));
  // ライセンスは `exports` に無いので、package.json の隣から取る
  const preact = join(await folderOf('preact', import.meta.dir), 'LICENSE');
  const editor = await folderOf('meguri', import.meta.dir);
  const crates = join(await folderOf('@meguri-dev/core', editor), 'licenses.txt');
  const aws = join(await folderOf('@meguri-dev/aws-icons', import.meta.dir), 'icons');
  const harfbuzz = join(dirname(crates), 'harfbuzz.txt');
  const pdfjs = join(await folderOf('pdfjs-dist', import.meta.dir), 'LICENSE');
  const colors = join(await folderOf('highlight.js', import.meta.dir), 'LICENSE');
  const [framework, first, second, painter, cutter, credit, icons, pdf, code] = await Promise.all(
    [
      preact,
      mathjax,
      parser,
      crates,
      harfbuzz,
      join(aws, 'README.md'),
      join(aws, 'LICENSE'),
      pdfjs,
      colors,
    ].map((file) => Bun.file(file).text()),
  );
  return [
    `preact (https://preactjs.com)\n\n${framework}`,
    `mathjax-full (https://www.mathjax.org)\n\n${first}`,
    `mhchemparser (https://github.com/mhchem/mhchemParser)\n\n${second}`,
    `meguri-painter\n\n${painter}`,
    `HarfBuzz (https://github.com/harfbuzz/harfbuzz)\n\n${cutter}`,
    `aws-icons-for-plantuml (https://github.com/awslabs/aws-icons-for-plantuml)\n\n${credit}\n\n${icons}`,
    `PDF.js (https://github.com/mozilla/pdf.js)\n\n${pdf}`,
    `highlight.js (https://highlightjs.org)\n\n${code}`,
  ].join('\n\n');
}

/** 使う人の言語の言葉を、本体と一緒に読み始める小さなプログラム。本体が動き出してからだと、往復 1 回分遅い。
 * 言語の選び方は readersLanguage.ts と同じ。 */
async function wordsAsked(outdir: string, parts: readonly string[]): Promise<string> {
  const codes = await Promise.all(parts.map((file) => Bun.file(join(outdir, file)).text()));
  const files = Object.entries(LANGUAGES).map(([name, { leads }]) => {
    const found = parts.find((_, i) => codes[i]?.includes(leads) === true);
    if (found === undefined) throw new Error(`no words were built: ${name}`);
    return [name, `./${found}`];
  });
  return `<script>
{
  const files = ${JSON.stringify(Object.fromEntries(files))};
  const known = navigator.languages.map((tag) => tag.toLowerCase().split('-')[0]).find((name) => name in files);
  document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: files[known ?? 'en'] }));
}
</script>`;
}

/** 後から読むファイルの CSS を消す。Bun は同じものを main の CSS にも入れるので、読むページは無く、オフライン用に取っておく量が増えるだけ。 */
async function dropCopies(outdir: string, main: string, parts: readonly string[]): Promise<void> {
  const rulesOf = async (file: string): Promise<string[]> => {
    const css = await Bun.file(join(outdir, file)).text();
    return css.split('}');
  };
  const known = new Set(await rulesOf(main));
  await Promise.all(
    parts.map(async (file) => {
      const rules = await rulesOf(file);
      if (rules.some((rule) => !known.has(rule))) throw new Error(`${file} has styles of its own`);
      await rm(join(outdir, file));
    }),
  );
}

/** PDF に入っていない文字（日本語など）と、JPEG 2000 や JBIG2 の画像、色を読むもの。PDF の中のプログラムを動かす quickjs は入れない。 */
const PDF_PARTS = [
  'cmaps/*',
  'standard_fonts/*',
  'iccs/*',
  'wasm/{jbig2,openjpeg,qcms}*',
  'wasm/LICENSE_{JBIG2,OPENJPEG,QCMS,PDFJS_JBIG2,PDFJS_OPENJPEG,PDFJS_QCMS}',
];

export async function buildApp(outdir: string): Promise<void> {
  await rm(outdir, { recursive: true, force: true });
  await bundle({
    entrypoints: [join(SRC, 'main.ts')],
    outdir,
    publicPath: './',
    // エディターの言葉は、使う人の言語の分だけを読む
    conditions: ['meguri-one-language'],
    // npm の meguri では、言葉はもう言語ごとのファイルに分かれている。別のリポジトリに分けるときは、この行を消す
    plugins: [wordFiles],
    // 数式を描く MathJax は大きいので、開いた図に数式があるときに読む別のファイルにする
    splitting: true,
    // 後から読むものを足すたびに、起動で読むファイルが細かく分かれて、起動が遅くなる。小さいものはまとめる
    minChunkSize: 16_384,
    naming: {
      entry: '[name]-[hash].[ext]',
      asset: '[name]-[hash].[ext]',
      chunk: 'part-[hash].[ext]',
    },
  });
  const built = await Array.fromAsync(new Bun.Glob('*').scan({ cwd: outdir }));
  const named = (ending: string): string => {
    const found = built.find((file) => file.startsWith('main-') && file.endsWith(ending));
    if (found === undefined) throw new Error(`no ${ending} was built`);
    return `./${found}`;
  };
  await dropCopies(
    outdir,
    named('.css').slice(2),
    built.filter((file) => /^part-.*\.css$/u.test(file)),
  );
  // 本体を読み終える前に、最初に要るほかのファイルも読み始める。遅い回線では、往復 1 回分早く出る
  const main = named('.js').slice(2);
  const parts = [...(await neededBy(outdir, main))]
    .filter((file) => file !== main)
    .map((file) => `<link rel="modulepreload" href="./${file}" />`);
  const words = await wordsAsked(
    outdir,
    built.filter((file) => /^part-.*\.js$/u.test(file)),
  );
  const page = await Bun.file(join(SRC, 'index.html')).text();
  await Promise.all([
    Bun.write(
      join(outdir, 'index.html'),
      page
        .replace('./main.css', named('.css'))
        .replace('./main.ts', named('.js'))
        .replace('</head>', `${[...parts, words].join('\n')}\n</head>`),
    ),
    licenses().then((text) => Bun.write(join(outdir, 'licenses.txt'), text)),
  ]);
  // PDF.js が、文字や画像の一部を読むときだけ取りに行くファイル
  const pdfjs = await folderOf('pdfjs-dist', import.meta.dir);
  await Promise.all(
    PDF_PARTS.map(async (part) => {
      const names = await Array.fromAsync(new Bun.Glob(part).scan({ cwd: pdfjs }));
      await Promise.all(
        names.map((name) => Bun.write(join(outdir, 'pdf', name), Bun.file(join(pdfjs, name)))),
      );
    }),
  );
  // The icons, the manifest and the service worker, and their tags in the page
  const { warnings } = await finish(outdir, {
    base: './',
    root: import.meta.dir,
    icon: 'src/icons/icon.png',
    manifest,
    // どの PDF にも要るものではないので、入れたときに全員へは配らない
    leaveOut: (name) => name.startsWith('pdf/'),
  });
  warnings.forEach((warning) => {
    console.warn(`okeru: ${warning}`);
  });
}

if (import.meta.main) {
  const outdir = process.argv[2];
  if (outdir === undefined) throw new Error('usage: bun packages/app/build.ts <folder>');
  await buildApp(outdir);
}
