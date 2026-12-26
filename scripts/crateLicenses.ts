/** The licenses of the crates that are built into a program, as one text to go with it. */
import { basename } from 'node:path';

/** Most crates leave the choice between MIT and another one. Those with one license name the file in many ways. */
const FILES = [/^LICEN[CS]E[-.]MIT/iu, /^LICEN[CS]E(?:\.\w+)?$/iu];

/** `one`: the name and the version, as the folder of its sources is called. */
async function licenseOf(one: string, cargoHome: string): Promise<string> {
  const files = await Array.fromAsync(
    new Bun.Glob(`registry/src/*/${one}/*`).scan({ cwd: cargoHome, absolute: true }),
  );
  const file = FILES.map((name) => files.find((path) => name.test(basename(path)))).find(Boolean);
  if (file === undefined) throw new Error(`${one}: no license among its files`);
  const text = await Bun.file(file).text();
  return text.replaceAll('\r\n', '\n').trim();
}

export async function crateLicenses(
  crate: string,
  target: string,
  cargoHome: string,
): Promise<string> {
  const tree =
    await Bun.$`cargo tree --locked --edges normal,no-proc-macro --target ${target} --prefix none --format ${'{p}'}`
      .cwd(crate)
      .text();
  // `kurbo v0.13.2`, some more than once. The crate itself comes with its folder
  const lines = tree
    .split('\n')
    .map((line) => /^(?<name>\S+) v(?<version>\S+)(?: \(\*\))?$/u.exec(line)?.groups)
    .map((groups) => (groups ? `${groups['name'] ?? ''}-${groups['version'] ?? ''}` : ''));
  const names = [...new Set(lines)].filter((one) => one !== '');
  names.sort((one, other) => (one < other ? -1 : 1));
  const texts = await Promise.all(
    names.map(async (one) => ({ one, text: await licenseOf(one, cargoHome) })),
  );
  const parts = Map.groupBy(texts, ({ text }) => text)
    .entries()
    .map(([text, users]) => `${users.map(({ one }) => one).join(', ')}\n\n${text}\n`);
  return [`Crates in the program of ${basename(crate)} (https://crates.io)\n`, ...parts].join(
    `\n${'-'.repeat(80)}\n\n`,
  );
}
