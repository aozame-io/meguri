/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { type SetPart, type Stage, type Thing, NO_THING } from '@meguri-dev/core';
import { drawnBy, partThings, routeFor } from '@meguri-dev/core/internal';

import { useEffect, useMemo, useRef, useState, type ReactNode } from '#jsx';
import { Accordion, Disclosure, Link, PictureCard, RowButton } from '#najimu-ui';

import { dragIn } from './dragIn';
import type { ClickEvent, OnAdded, PressEvent } from './events';
import { pictured } from './keptDrawing';
import type { ReadSet } from './useIconSets';
import type { DiagramWords } from './words';

import s from './palette.module.css';

type Common = { stage: () => Stage | undefined; words: DiagramWords; onAdded: OnAdded };

type LaterProps = {
  title: string;
  level: 3 | 4;
  open?: boolean;
  onOpen?: () => void;
  children: () => ReactNode;
};
/** What is in it is made when it is opened: hundreds of pictures would slow down the whole list. */
export function Later({ title, level, open = false, onOpen, children }: LaterProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(open);
  const latestRef = useRef(onOpen);
  useEffect(() => {
    latestRef.current = onOpen;
  });
  useEffect(() => {
    const details = ref.current?.querySelector('details') ?? null;
    const toggled = (): void => {
      if (details?.open !== true) return;
      setIsOpen(true);
      latestRef.current?.();
    };
    toggled();
    details?.addEventListener('toggle', toggled);
    return () => details?.removeEventListener('toggle', toggled);
  }, []);
  return (
    <div ref={ref}>
      <Disclosure title={title} level={level} open={open}>
        {isOpen ? children() : null}
      </Disclosure>
    </div>
  );
}

/** The small picture of a part in the list. */
function pictureOf(part: SetPart, parts: readonly SetPart[]): string {
  if (part.kind === 'icon') return part.image;
  if (part.kind === 'frame' && part.image !== undefined) return part.image;
  return pictured(drawnBy(part.name, (home) => partThings(part, parts, home))).picture;
}

type OnePartProps = Common & { part: SetPart; parts: readonly SetPart[] };
function OnePart({ part, parts, stage, onAdded }: OnePartProps) {
  const { name } = part;
  const picture = useMemo(() => pictureOf(part, parts), [part, parts]);
  const things = (): Thing[] => {
    const now = stage();
    const route = now === undefined ? 'around' : routeFor(now.editor.diagram());
    // It gets into a layer when it is put there
    return partThings(part, parts, { layer: NO_THING, route });
  };
  const given = {
    title: name,
    'aria-label': name,
    onPointerDown: (event: PressEvent) => dragIn(event, { stage, what: things(), onAdded }),
    onClick: (event: ClickEvent) => {
      const commands = stage()?.commands;
      if (part.kind === 'plan') {
        commands?.stampBelow(things());
        commands?.fit();
      } else if (part.kind === 'frame') commands?.addFrame(things());
      else if (!event.altKey || commands?.addJoined(things()) !== true)
        commands?.addToMiddle(things());
      onAdded(event);
    },
  };
  // One letter in the search finds hundreds of them, and only a few are in sight
  const image = <img loading="lazy" src={picture} alt="" draggable={false} />;
  if (part.kind === 'plan')
    return (
      <li className={s['own']}>
        <PictureCard
          size="s"
          {...given}
          className={s['plan']}
          picture={<span className={s['plan-picture']}>{image}</span>}
        />
      </li>
    );
  return (
    <li className={s['own']}>
      <RowButton
        {...given}
        size="s"
        className={s['own-shape']}
        icon={
          <span
            className={s['part-picture']}
            style={part.kind === 'icon' && part.back !== undefined ? { background: part.back } : {}}
          >
            {image}
          </span>
        }
      />
    </li>
  );
}

type PartsProps = Common & { shown: readonly SetPart[]; parts: readonly SetPart[] };
/** Those parts of a set with their names. */
export function PartList({ shown, ...given }: PartsProps) {
  return (
    <ul className={s['own-list']}>
      {shown.map((part) => (
        <OnePart key={part.id} part={part} {...given} />
      ))}
    </ul>
  );
}

type IconSetListProps = Common & ReadSet & { open: boolean; onOpen: () => void };
/** All that is in a set, by its groups. */
export function IconSetList({ set, parts, open, onOpen, ...common }: IconSetListProps) {
  const { words } = common;
  const { name, credit } = set;
  return (
    <Later title={name} level={3} open={open} onOpen={onOpen}>
      {() => (
        <div className={s['kind-rows']}>
          {typeof parts === 'string' ? (
            <p className={s['none']} role={parts === 'reading' ? 'status' : 'alert'}>
              {parts === 'reading' ? words.readingSet : words.unreadSet(name)}
            </p>
          ) : (
            <Accordion>
              {[...Map.groupBy(parts, ({ group }) => group)].map(([group, shown]) => (
                <Later key={group} title={group} level={4}>
                  {() => <PartList shown={shown} parts={parts} {...common} />}
                </Later>
              ))}
            </Accordion>
          )}
          {credit === undefined ? null : (
            <p className={s['none']}>
              <Link href={credit.href} target="_blank" rel="noreferrer">
                {credit.text}
              </Link>
            </p>
          )}
        </div>
      )}
    </Later>
  );
}
