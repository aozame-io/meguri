/** The file that the window was begun with, in the way that Chrome gives one to an installed app. */
import { askWindow, onTold } from '@meguri-dev/window/over';

import type { FileHandle, Platform } from '../../app/src/platform';

const ADDRESS = '/_file';

function save(text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = onTold((told) => {
      if (told.type !== 'saved') return;
      stop();
      if (told.yes) resolve();
      else reject(new Error('the file was not written'));
    });
    askWindow(['save', text]);
  });
}
const handleOf = (name: string): FileHandle => ({
  name,
  async getFile() {
    const got = await fetch(ADDRESS, { cache: 'no-store' });
    if (!got.ok) throw new Error('the file cannot be read');
    const lastModified = Number(got.headers.get('x-changed'));
    return new File([await got.arrayBuffer()], name, { lastModified });
  },
  createWritable() {
    let whole = '';
    return Promise.resolve({
      write(text) {
        whole += text;
        return Promise.resolve();
      },
      close: () => save(whole),
    });
  },
});

export function giveFile(): void {
  const name: unknown = Reflect.get(globalThis, 'openedWith');
  if (typeof name !== 'string') return;
  const launchQueue: Platform['launchQueue'] = {
    setConsumer: (consumer) => consumer({ files: [handleOf(name)] }),
  };
  Object.assign(globalThis, { launchQueue });
}
