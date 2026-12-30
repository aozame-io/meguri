/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { DiagramError, type Commands } from '@meguri-dev/core';
import type { HtmlLeftOut } from '@meguri-dev/core/internal';

import { CodeIcon } from '#icons';
import { useEffect, useId, useState } from '#jsx';
import { Button, Notice, ToolButton } from '#najimu-ui';

import { ChooseRow } from './fields';
import { TextWindow } from './fromText';
import type { DiagramWords } from './words';

/** Those of a phone, a tablet and two windows. */
const WIDTHS = [375, 768, 1024, 1280];
type HtmlWindowProps = {
  id: string;
  title: string;
  action: string;
  words: DiagramWords;
  html?: string;
  width?: number | undefined;
  /** Draws it. `false` when there is nothing to be seen in it. */
  draw: (html: string, width: number | undefined) => Promise<boolean>;
};

/** The window for HTML and how wide it is laid out. */
function HtmlWindow({ id, title, action, words, html = '', width, draw }: HtmlWindowProps) {
  const [wide, setWide] = useState(width);
  useEffect(() => setWide(width), [html, width]);
  const offered = [...new Set([...WIDTHS, ...(width === undefined ? [] : [width])])];
  return (
    <TextWindow
      id={id}
      title={title}
      field={words.htmlField}
      hint={words.htmlHint}
      text={html}
      action={action}
      unknown={words.noHtml}
      words={words}
      take={async (text) => {
        if (!(await draw(text, wide))) throw new DiagramError('nothing of it can be seen');
      }}
    >
      <ChooseRow
        label={words.htmlWidth}
        value={String(wide ?? '')}
        options={[
          ['', words.asItNeeds],
          ...offered
            .toSorted((a, b) => a - b)
            .map((one) => [String(one), `${String(one)} px`] as const),
        ]}
        onChange={(to) => setWide(to === '' ? undefined : Number(to))}
      />
    </TextWindow>
  );
}

type HtmlButtonProps = {
  className: string | undefined;
  words: DiagramWords;
  commands: () => Commands | undefined;
  onAdded: () => void;
};
/** Among the shapes: opens the window, and puts a picture of the HTML on the page. */
export function HtmlButton({ className, words, commands, onAdded }: HtmlButtonProps) {
  const id = useId();
  return (
    <>
      <ToolButton className={className} icon={<CodeIcon />} label={words.fromHtml} opens={id} />
      <HtmlWindow
        id={id}
        title={words.fromHtml}
        action={words.insert}
        words={words}
        draw={async (html, width) => {
          const isThere = (await commands()?.addHtml(html, { width })) === true;
          if (isThere) onAdded();
          return isThere;
        }}
      />
    </>
  );
}

type EditHtmlProps = { commands: Commands; words: DiagramWords; image: string };
/** With a picture of HTML chosen: opens what it was made of. */
export function EditHtml({ commands, words, image }: EditHtmlProps) {
  const id = useId();
  const [source, setSource] = useState<Awaited<ReturnType<Commands['html']>>>(undefined);
  useEffect(() => {
    let isLate = false;
    const read = async (): Promise<void> => {
      const found = await commands.html();
      if (!isLate) setSource(found);
    };
    void read();
    return () => {
      isLate = true;
    };
  }, [commands, image]);
  if (source === undefined || !commands.hasHtml()) return null;
  return (
    <>
      <Button size="s" opens={id}>
        {words.editHtml}
      </Button>
      <HtmlWindow
        id={id}
        title={words.editHtml}
        action={words.drawAgain}
        words={words}
        html={source.html}
        width={source.width}
        draw={(html, width) => commands.redrawHtml(html, width)}
      />
    </>
  );
}

export type LeftOut = readonly HtmlLeftOut[];
type HtmlLeftProps = { left: LeftOut; words: DiagramWords; onClose: () => void };
/** Says what of the last HTML is not in its picture. */
export function HtmlLeft({ left, words, onClose }: HtmlLeftProps) {
  if (left.length === 0) return null;
  return (
    <Notice onClose={onClose}>
      {words.htmlLeft(...left.map((what) => words.htmlLefts[what]))}
    </Notice>
  );
}
