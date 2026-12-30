/** The files that a page is made of, apart or as one. */
import type { ExportedFile } from '../draw/exports';
import type { Site } from './site';

const bytesOf = (address: string): Blob => {
  const at = address.indexOf(',');
  const [head, body] = [address.slice(0, at), address.slice(at + 1)];
  const type = /^data:(?<type>[^;,]*)/u.exec(head)?.groups?.['type'] ?? '';
  return head.endsWith(';base64')
    ? new Blob([Uint8Array.fromBase64(body)], { type })
    : new Blob([decodeURIComponent(body)], { type });
};

const text = (name: string, content: string, type: string): ExportedFile => ({
  name,
  file: new Blob([content], { type }),
});
/** With their names in a folder, `index.html` first. `archiveOf` puts them into one file. */
export function siteFiles({ html, css, js, pictures, fonts }: Site): ExportedFile[] {
  return [
    text('index.html', html, 'text/html'),
    text('style.css', css, 'text/css'),
    text('script.js', js, 'text/javascript'),
    ...pictures.map(({ name, content }) =>
      'svg' in content
        ? text(name, content.svg, 'image/svg+xml')
        : { name, file: bytesOf(content.data) },
    ),
    ...fonts.map(({ name, file }) => ({ name, file: bytesOf(file) })),
  ];
}

/** All of it in one text of HTML, to be shown at once. */
export function siteInOne({ html, css, js, pictures, fonts }: Site): string {
  const sheet = fonts.reduce(
    (all, { name, file }) => all.replace(`url(${name})`, () => `url(${file})`),
    css,
  );
  const addresses = new Map(
    pictures.map(({ name, content }) => [
      name,
      'svg' in content
        ? `data:image/svg+xml,${encodeURIComponent(content.svg)}`
        : content.data.replaceAll('"', '%22'),
    ]),
  );
  return html
    .replaceAll(/(?<= (?:src|poster)=")images\/[^"]+/gu, (name) => addresses.get(name) ?? name)
    .replace(
      '<link rel="stylesheet" href="style.css">',
      () => `<style>\n${sheet.replaceAll('</', String.raw`<\/`)}</style>`,
    )
    .replace('    <script src="script.js" defer></script>\n', '')
    .replace('  </body>', () => `    <script>\n${js}</script>\n  </body>`);
}
