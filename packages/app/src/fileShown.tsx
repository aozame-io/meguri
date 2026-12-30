/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Empty, Notice } from '@najimu/ui/preact';
import { mathjax } from 'meguri/math';
import { DiagramEditor } from 'meguri/preact';

import { useEffect, useState } from '#jsx';

import type { FilesWords } from './filesWords';
import { PdfView } from './pdfView';
import type { Seen } from './seen';

import s from './files.module.css';

type PictureProps = { file: File; type: string; words: FilesWords };
/** A picture runs no script, also not one of SVG. */
function Picture({ file, type, words }: PictureProps) {
  const [address, setAddress] = useState<string | undefined>(undefined);
  const [isBroken, setIsBroken] = useState(false);
  useEffect(() => {
    const next = URL.createObjectURL(new Blob([file], { type }));
    setAddress(next);
    return () => URL.revokeObjectURL(next);
  }, [file, type]);
  if (isBroken)
    return (
      <Notice tone="danger" alert>
        {words.notRead}
      </Notice>
    );
  return (
    <div className={s['picture']}>
      {address === undefined ? null : (
        <img src={address} alt={file.name} onError={() => setIsBroken(true)} />
      )}
    </div>
  );
}

export function FileShown({ seen, words }: { seen: Seen; words: FilesWords }) {
  const { file } = seen;
  if (seen.kind === 'pdf') return <PdfView file={file} words={words} />;
  if (seen.kind === 'picture') return <Picture file={file} type={seen.type} words={words} />;
  if (seen.kind === 'none') {
    return (
      <div className={s['none']}>
        <Empty title={words.noKind}>{words.noKindText}</Empty>
      </div>
    );
  }
  if (seen.kind === 'drawing') {
    return (
      <DiagramEditor
        className={s['drawing']}
        label={file.name}
        name={file.name.replace(/\.[a-z]+$/iu, '')}
        diagram={seen.diagram}
        formulas={mathjax}
        readOnly
      />
    );
  }
  return (
    <>
      {seen.isCut ? <Notice>{words.cut}</Notice> : null}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keys scroll it */}
      <pre className={s['text']} tabIndex={0} role="region" aria-label={file.name}>
        {seen.text}
      </pre>
    </>
  );
}
