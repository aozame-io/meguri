/** The elements that the shapes of a drawing become, each with what lies in it. */
import type { ThingId } from '../brands';
import type { Scene } from '../draw/scene';
import type { Measure } from '../draw/text';
import type { Rule } from '../editor/placeRules';
import { screenOf } from '../editor/screens';
import { stackAround } from '../editor/stackParts';
import { plain, type Shape } from '../model';
import { nameOf } from '../play/moves';
import type { Placed } from '../shapes/place';
import { ROW } from '../shapes/tables';
import type { Element } from './elements';
import type { Gathered } from './gathering';
import { isBoxy, linesOf, type Looks } from './look';
import type { Memory } from './memory';
import { nameOfShape } from './names';
import { boxIn, drawnRules, px, type Drawn, type Pictures } from './pictures';
import type { Variants } from './variants';
import { BEHIND, fittingOf, videoOf } from './videos';
import { isForPointer, linkOf, type Wiring } from './wiring';
import { apart, hasWords, NOTHING, isWritten, worded } from './words';

const isAbsolute = (rules: readonly Rule[]): boolean =>
  rules.some(([name, value]) => name === 'position' && value === 'absolute');
const withAttrs = (one: Element, attrs: Element['attrs']): Element => ({
  ...one,
  attrs: { ...one.attrs, ...attrs },
});
const HTML_BLOCK = /<(?:div|ul|ol|table|hr)\b/u;

type Known = {
  readonly scene: Scene;
  readonly measure: Measure;
  readonly found: Gathered;
  readonly look: Looks;
  readonly files: Pictures;
  readonly wiring: Wiring;
  readonly memory: Memory;
  readonly variants: Variants;
};
export function builder({ scene, measure, found, look, files, wiring, memory, variants }: Known) {
  const { screens, family } = found;
  const { names, doingsAt, linesIn } = wiring;
  const rank = new Map(scene.order.map(({ id }, i) => [id, i]));
  const rankOf = (id: ThingId): number => rank.get(id) ?? 0;

  const cornerOf = (shape: Shape): { x: number; y: number } => {
    const { x = 0, y = 0 } = scene.placed.get(shape.id)?.box ?? {};
    const { left, top } = linesOf(shape);
    return { x: x + left, y: y + top };
  };
  const image = (drawn: Drawn, name: string, more: readonly Rule[] = [], alt = ''): Element => ({
    tag: 'img',
    attrs: {
      class: look.classFor([...drawnRules(drawn), ...more], name),
      src: drawn.file,
      alt,
    },
  });
  const lineOf = (id: ThingId, home: Shape): Element[] => {
    const drawn = files.whole(scene, id, 'line');
    return drawn === undefined
      ? []
      : [image({ ...drawn, box: boxIn(drawn.box, cornerOf(home)) }, 'line')];
  };

  type Inner = { readonly id: ThingId; readonly shape: Shape | undefined };
  const innerOf = (shape: Shape): Inner[] =>
    [
      ...(family.within.get(shape.id) ?? []).flatMap((one): Inner[] =>
        one.kind === 'shape' ? [{ id: one.id, shape: one }] : [],
      ),
      ...(linesIn.get(shape.id) ?? []).map((id): Inner => ({ id, shape: undefined })),
    ].toSorted((a, b) => rankOf(a.id) - rankOf(b.id));
  const hasDoings = (shape: Shape): boolean =>
    innerOf(shape).some(
      ({ id, shape: inner }) => inner !== undefined && (doingsAt.has(id) || hasDoings(inner)),
    );

  const isPressable = (shape: Shape): boolean => doingsAt.has(shape.id) || hasDoings(shape);

  /** Whether there is a text on it, or on what lies in it. */
  const says = (shape: Shape): boolean =>
    hasWords(shape) ||
    innerOf(shape).some(({ shape: inner }) => inner !== undefined && says(inner));

  /** A picture or a video that is all of a shape. */
  const media = (shape: Shape, name: string, isInButton: boolean): Element | undefined => {
    const { image: address, film, crop, small, tooltip } = shape;
    if (crop !== undefined || small !== undefined || !isBoxy(shape) || hasWords(shape))
      return undefined;
    if (innerOf(shape).length > 0) return undefined;
    const video = videoOf(shape, { files, name, isPressed: isInButton });
    const src = film === undefined ? files.file(address ?? '', name) : video?.attrs['src'];
    if (src === undefined || src === '') return undefined;
    const rules = look.rulesFor({ shape, box: shape.box, rotation: 0 }, false);
    const fitting = film === undefined ? [] : fittingOf(shape);
    const attrs = {
      id: names.get(shape.id),
      class: look.classFor([...rules, ...fitting], name, shape.motion && shape),
      src,
      title: tooltip,
    };
    if (video !== undefined) return withAttrs(video, attrs);
    return { tag: 'img', attrs: { ...attrs, alt: shape.name ?? '' } };
  };

  const build = (shape: Shape, isInButton: boolean): Element[] => {
    const name = nameOfShape(shape);
    const doings = doingsAt.get(shape.id) ?? [];
    // What begins with a time of a video, or a while after, needs no button
    if (!doings.some(isForPointer)) {
      const seen = media(shape, name, isInButton);
      if (seen !== undefined) return [seen];
    }
    const inner = innerOf(shape);
    const isMasked = inner.some(({ shape: one }) => one?.masks === true);
    const isWhole =
      isMasked ||
      shape.chart !== undefined ||
      isWritten(shape, measure) ||
      (shape.textLook.along !== undefined && hasWords(shape)) ||
      // What can be pressed in it is there once, and works
      (shape.repeats !== undefined && !isPressable(shape));
    const { box, words } = isWhole
      ? { box: { ...shape, text: [] }, words: undefined }
      : apart(shape, inner.length === 0);
    const edges = scene.placed.get(shape.id)?.edges;
    const isPressed = doings.some(isForPointer);
    const video = isWhole
      ? undefined
      : videoOf(shape, { files, name, isPressed: isPressed || isInButton });
    const isPictured =
      video === undefined && (shape.image !== undefined || shape.film !== undefined);
    const isDrawn = isWhole || !isBoxy(shape) || isPictured;
    const direct = words === undefined && hasWords(box) ? worded(box, measure) : undefined;
    const placed: Placed = {
      shape: direct?.shape ?? box,
      box: shape.box,
      rotation: 0,
      edges,
    };
    const whole = isWhole ? files.whole(scene, shape.id, name) : undefined;
    const form =
      whole === undefined
        ? isDrawn && shape.shape !== ROW && shape.shape !== 'group'
          ? files.form(shape, name)
          : undefined
        : { ...whole, box: boxIn(whole.box, cornerOf(shape)) };
    const isLink = linkOf(doings);
    const isNested = isPressed && (isInButton || hasDoings(shape));
    const tag =
      isLink !== undefined && !isNested
        ? 'a'
        : isPressed && !isNested
          ? 'button'
          : isInButton
            ? 'span'
            : shape.shape === 'text' && inner.length === 0 && !HTML_BLOCK.test(direct?.html ?? '')
              ? 'p'
              : 'div';
    const isHeld = isInButton || tag === 'button' || tag === 'a';
    const hasInner = inner.length > 0 || (form ?? video) !== undefined || words !== undefined;
    // What fills it would else make it as wide as a text on one line
    const isFixed =
      shape.sizing?.width === 'content' &&
      (screens.includes(shape.id) ||
        (shape.stack?.way === 'column' &&
          inner.some(({ shape: one }) => one?.sizing?.width === 'fill')));
    const rules = look
      .rulesFor(placed, isDrawn)
      .map((rule) =>
        rule[0] === 'width' && isFixed ? (['width', px(shape.box.width)] as const) : rule,
      )
      // All of it is in the picture, turned and faint as it is
      .filter(([rule]) => !isWhole || !/^(?:rotate|opacity|mix-blend-mode)$/u.test(rule));
    const isStaying = shape.stays === true && stackAround(family, shape) !== undefined;
    const isDragged = doings.some(({ trigger }) => trigger?.on === 'drag');
    const all: Rule[] = [
      ...(isStaying
        ? ([
            ['position', 'sticky'],
            ['top', px(shape.box.y)],
            ['z-index', '1'],
          ] satisfies Rule[])
        : hasInner && !isAbsolute(rules)
          ? ([['position', 'relative']] satisfies Rule[])
          : []),
      ...rules,
      ...((form ?? video) === undefined ? [] : ([['isolation', 'isolate']] satisfies Rule[])),
      ...(direct?.rules.filter(([, value]) => value !== undefined) ?? []),
      ...(isDragged ? ([['touch-action', 'none']] satisfies Rule[]) : []),
    ];
    // What it lies in is said first
    const own = names.get(shape.id);
    const isScreen = own !== undefined && screens.includes(shape.id);
    if (isScreen) look.forId(own, all, shape.motion && shape);
    const className = isScreen ? 'screen' : look.classFor(all, name, shape.motion && shape);
    const children = [
      // Behind what it says
      ...(form === undefined
        ? []
        : [image(form, `${name}-form`, [['z-index', '-1']], isWhole ? plain(shape.text) : '')]),
      ...(video === undefined
        ? []
        : [
            withAttrs(video, {
              class: look.classFor([...BEHIND, ...fittingOf(shape)], `${name}-video`),
            }),
          ]),
      ...(words === undefined ? [] : build(words, isHeld)),
      ...(isWhole ? [] : insideOf(shape, isHeld)),
    ];
    const lines = direct?.lines;
    if (lines !== undefined) look.use('cut');
    const html = direct?.html;
    if (html?.includes('<td') === true) look.use('table');
    // The text by itself changes with what it was taken from
    const said = memory.wordsOf(shape.id) ?? memory.wordsOf(shape.id.replace(/ text$/u, ''));
    const changing = direct === undefined ? undefined : said;
    return [
      {
        tag,
        attrs: {
          type: tag === 'button' ? 'button' : undefined,
          href: tag === 'a' ? isLink : undefined,
          target: tag === 'a' ? '_blank' : undefined,
          rel: tag === 'a' ? 'noopener' : undefined,
          role: isPressed && isNested ? 'button' : undefined,
          tabindex: isPressed && isNested ? '0' : undefined,
          id: own,
          class: className,
          'aria-label': isPressed && !says(shape) ? doings[0]?.label : undefined,
          title: shape.tooltip,
          'data-words': lines === undefined ? changing : undefined,
        },
        words:
          lines === undefined
            ? html
            : `<span class="cut" style="-webkit-line-clamp: ${String(lines)}"${changing === undefined ? '' : ` data-words="${changing}"`}>${html ?? ''}</span>`,
        children,
      },
    ];
  };
  /** On a real screen, a shape without a text that leads on only marks a place of it. */
  const seenOn = (home: Shape, shape: Shape): Shape =>
    screenOf(home) !== undefined && doingsAt.has(shape.id) && nameOf(scene, shape.id) === ''
      ? { ...shape, look: { ...shape.look, ...NOTHING } }
      : shape;
  /** What may be shown and hidden says by what, and a variant which one it is. */
  const turned = (id: ThingId, built: readonly Element[]): readonly Element[] => {
    const variant = variants.get(id);
    const by = memory.shownBy(id);
    const made =
      variant === undefined
        ? built
        : built.map((one) =>
            withAttrs(one, {
              'data-of': variant.of,
              'data-is': variant.is,
              hidden: variant.isFirst ? undefined : true,
            }),
          );
    if (by === undefined) return made;
    const attrs = { 'data-shown': by.name, hidden: by.isSeen ? undefined : (true as const) };
    if (variant === undefined) return made.map((one) => withAttrs(one, attrs));
    // Each of the two hides it by itself
    look.use('group');
    return [{ tag: 'div', attrs: { class: 'group', ...attrs }, children: made }];
  };
  const insideOf = (shape: Shape, isInButton: boolean): Element[] => {
    const parts = innerOf(shape).map(({ id, shape: inner }) => ({
      stays: inner?.stays === true,
      made: turned(
        id,
        inner === undefined ? lineOf(id, shape) : build(seenOn(shape, inner), isInButton),
      ),
    }));
    const isScrolled = shape.clips === true && shape.scrolls !== undefined;
    if (!isScrolled || shape.stack !== undefined || !parts.some(({ stays }) => stays))
      return parts.flatMap(({ made }) => made);
    look.use('scroll');
    const from = parts.findIndex(({ stays }) => !stays);
    const kept = (some: typeof parts): Element[] =>
      some.flatMap(({ stays, made }) => (stays ? made : []));
    return [
      ...kept(parts.slice(0, Math.max(0, from))),
      {
        tag: 'div',
        attrs: { class: 'scroll' },
        children: parts.flatMap(({ stays, made }) => (stays ? [] : made)),
      },
      ...kept(parts.slice(Math.max(0, from))),
    ];
  };
  return (shape: Shape): Element[] => build(shape, false);
}
