/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { MinusIcon, PlusIcon } from '@najimu/icons/preact';
import { Notice, ToolButton } from '@najimu/ui/preact';
import type { PDFPageProxy } from 'pdfjs-dist';

import { useEffect, useRef, useState } from '#jsx';

import type { FilesWords } from './filesWords';
import { drawPage, isLocked, openPdf, ratioOf, type Pdf } from './pdf';

import s from './files.module.css';

/** The widest that a page is at first, and how much larger or smaller it gets. */
const WIDEST = 900;
const STEP = 1.25;
const LEAST = 0.4;
const MOST = 5;
const A4 = Math.SQRT2;

/** Nothing for one that is damaged: it stays white. */
async function pageOf(pdf: Pdf, number: number): Promise<PDFPageProxy | undefined> {
  try {
    return await pdf.getPage(number);
  } catch {
    return undefined;
  }
}

type PageProps = { pdf: Pdf; number: number; width: number; first: number; label: string };
/** One page. It is only drawn while it is near what is in sight: a long PDF would fill the memory. */
function Page({ pdf, number, width, first, label }: PageProps) {
  const rowRef = useRef<HTMLLIElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);
  const [ratio, setRatio] = useState(first);
  useEffect(() => {
    const row = rowRef.current;
    if (row === null) return undefined;
    const watch = new IntersectionObserver(([one]) => setIsNear(one?.isIntersecting === true), {
      root: row.closest('[data-pages]'),
      rootMargin: '100% 0px',
    });
    watch.observe(row);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!isNear) return undefined;
    let stop: (() => void) | undefined;
    let isOver = false;
    const draw = async (): Promise<void> => {
      const page = await pageOf(pdf, number);
      const [canvas, text] = [canvasRef.current, textRef.current];
      if (isOver || page === undefined || canvas === null || text === null) return;
      setRatio(ratioOf(page));
      stop = drawPage(page, width, canvas, text);
    };
    void draw();
    return () => {
      isOver = true;
      stop?.();
    };
  }, [pdf, number, width, isNear]);
  return (
    <li
      ref={rowRef}
      className={s['page']}
      aria-label={label}
      style={{ width: `${String(width)}px`, height: `${String(width * ratio)}px` }}
    >
      {isNear ? (
        <>
          <canvas ref={canvasRef} aria-hidden="true" />
          <div ref={textRef} className={s['letters']} />
        </>
      ) : null}
    </li>
  );
}

type Read = { pdf: Pdf; ratio: number };
export function PdfView({ file, words }: { file: File; words: FilesWords }) {
  const roomRef = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState<Read | undefined>(undefined);
  const [failed, setFailed] = useState<'locked' | 'notRead' | undefined>(undefined);
  const [room, setRoom] = useState(0);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    let isOver = false;
    const { pdf: opening, close } = openPdf(file);
    const open = async (): Promise<void> => {
      try {
        const pdf = await opening;
        const page = await pageOf(pdf, 1);
        const ratio = page === undefined ? A4 : ratioOf(page);
        if (!isOver) setRead({ pdf, ratio });
      } catch (error) {
        if (!isOver) setFailed(isLocked(error) ? 'locked' : 'notRead');
      }
    };
    void open();
    return () => {
      isOver = true;
      close();
    };
  }, [file]);
  useEffect(() => {
    const element = roomRef.current;
    if (element === null) return undefined;
    const watch = new ResizeObserver(() => setRoom(element.clientWidth));
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  const width = Math.round(Math.min(room - 32, WIDEST) * zoom);
  const count = read?.pdf.numPages ?? 0;
  return (
    <>
      <div className={s['tools']}>
        <ToolButton
          icon={<MinusIcon />}
          label={words.smaller}
          disabled={zoom / STEP < LEAST}
          onClick={() => setZoom(zoom / STEP)}
        />
        <span>{`${String(Math.round(zoom * 100))}%`}</span>
        <ToolButton
          icon={<PlusIcon />}
          label={words.larger}
          disabled={zoom * STEP > MOST}
          onClick={() => setZoom(zoom * STEP)}
        />
      </div>
      {failed === undefined ? null : (
        <Notice tone="danger" alert>
          {words[failed]}
        </Notice>
      )}
      <div
        ref={roomRef}
        className={s['pages']}
        data-pages=""
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keys scroll it
        tabIndex={0}
        role="region"
        aria-label={file.name}
      >
        {read === undefined || width <= 0 ? null : (
          <ol>
            {Array.from({ length: count }, (_, at) => (
              <Page
                key={at}
                pdf={read.pdf}
                number={at + 1}
                width={width}
                first={read.ratio}
                label={words.page(at + 1, count)}
              />
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
