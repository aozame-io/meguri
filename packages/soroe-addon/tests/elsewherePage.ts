/** A page of another site for `browser.test.ts`: it draws a part of the catalog whose address it is given. */
import { createStage, openCatalog } from '@meguri-dev/core';

import { partShape, propsOf, withProps } from '../../core/src/catalog/placed';
import { patched } from '../../core/src/editor/edits';
import { newDiagram } from '../../core/src/model';

const host = document.createElement('div');
host.style.cssText = 'position:relative;width:1200px;height:800px';
document.body.append(host);
// As `stage.css` has it
const style = document.createElement('style');
style.textContent =
  '.meguri-screen { position: absolute } iframe { border: 0; width: 100%; height: 100% }';
document.head.append(style);
const address = new URLSearchParams(location.search).get('catalog') ?? '';
const catalog = await openCatalog(address);
const stage = createStage(host, {
  diagram: newDiagram(),
  screens(name, { props, follow }) {
    const frame = catalog.show(name, props);
    if (frame !== undefined) follow(frame.set);
    return frame?.element;
  },
});
stage.appear();
const part = catalog.parts.find(({ name }) => name === 'Pages');
const [story] = part?.stories ?? [];
if (part !== undefined && story !== undefined)
  stage.commands.addToMiddle([partShape({ ...part, catalog: catalog.address, story })]);

const only = () => stage.editor.page().things.find((thing) => thing.kind === 'shape');
Object.assign(globalThis, {
  box: () => only()?.box,
  isOlder: () => catalog.isOlder?.(),
  give(props: Record<string, string>) {
    stage.editor.edit((page) =>
      patched(page, [only()?.id ?? ''], (one) =>
        one.kind === 'shape' ? withProps(one, { ...propsOf(one), ...props }) : one,
      ),
    );
  },
});
