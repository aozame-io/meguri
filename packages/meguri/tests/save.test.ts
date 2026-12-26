/** Saving a text as a file (src/save.ts): a link that is pressed, and an address that is given back. */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { askFile, saveFile, saveText } from '../src/save';

setupDom();

test('a text is saved under the name, and its address is given back a while later', () => {
  const later: (() => void)[] = [];
  const timer = spyOn(globalThis, 'setTimeout').mockImplementation(((work: () => void) => {
    later.push(work);
    return 0;
  }) as never);
  const create = spyOn(URL, 'createObjectURL').mockReturnValue('blob:saved');
  const revoke = spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  const pressed: string[] = [];
  const click = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function clicked(
    this: HTMLAnchorElement,
  ) {
    pressed.push(`${this.download} ← ${this.href}`);
  });
  try {
    void saveText('<svg/>', 'plan.svg', 'image/svg+xml');
    expect(pressed).toEqual(['plan.svg ← blob:saved']);
    expect(document.querySelectorAll('a')).toHaveLength(0);
    // Safari still reads the address right after the click
    expect(revoke).not.toHaveBeenCalled();
    later.forEach((work) => {
      work();
    });
    expect(revoke).toHaveBeenCalledWith('blob:saved');
  } finally {
    [timer, create, revoke, click].forEach((spy) => {
      spy.mockRestore();
    });
  }
});

describe('on an iPhone', () => {
  let sent: File[] = [];
  const phone = (share: () => Promise<void>): void => {
    sent = [];
    Object.entries({
      standalone: false,
      maxTouchPoints: 5,
      canShare: () => true,
      async share({ files }: { files: File[] }) {
        sent.push(...files);
        await share();
      },
    }).forEach(([name, value]) => {
      Object.defineProperty(navigator, name, { value, configurable: true });
    });
  };
  afterEach(() => {
    ['standalone', 'maxTouchPoints', 'canShare', 'share'].forEach((name) => {
      Reflect.deleteProperty(navigator, name);
    });
  });
  const drawing = new Blob(['{}'], { type: 'application/vnd.meguri+json' });

  test('a file goes to the sheet that can save it, under its name', async () => {
    phone(async () => {});
    expect(await saveFile(drawing, 'plan.megu')).toBe(true);
    expect(sent.map(({ name, type }) => [name, type])).toEqual([
      ['plan.megu', 'application/octet-stream'],
    ]);
    await saveFile(new Blob([''], { type: 'image/png' }), 'plan.png');
    expect(sent.at(-1)?.type).toBe('image/png');
  });
  test('closing the sheet saves nothing, and a refusal makes it a download', async () => {
    const click = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    try {
      phone(async () => {
        throw new DOMException('closed', 'AbortError');
      });
      expect(await saveFile(drawing, 'plan.megu')).toBe(false);
      expect(click).not.toHaveBeenCalled();
      phone(async () => {
        throw new DOMException('too late', 'NotAllowedError');
      });
      expect(await saveFile(drawing, 'plan.megu')).toBe(true);
      expect(click).toHaveBeenCalledTimes(1);
    } finally {
      click.mockRestore();
    }
  });
  test('any file can be chosen, as it does not know ours', () => {
    const field = Object.assign(document.createElement('input'), { type: 'file', accept: '.megu' });
    askFile(field);
    expect(field.accept).toBe('.megu');
    phone(async () => {});
    askFile(field);
    expect(field.hasAttribute('accept')).toBe(false);
  });
});
