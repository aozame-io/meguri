/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What can be put on a drawing, each with a picture: beside it, and above it on a phone. */
import { StepButton, type Canvas, type StepKind } from 'meguri/preact';

import { ICONS } from './icons';

type Props = {
  canvas: Canvas;
  kinds: readonly StepKind[];
  /** The one that is looked at. */
  looked: string | undefined;
  onLook: (kind: string) => void;
};
export function Palette({ canvas, kinds, looked, onLook }: Props) {
  return (
    <div className="list">
      {kinds.map(({ name, title }) => (
        <StepButton
          key={name}
          canvas={canvas}
          kind={name}
          className={looked === name ? 'new looked' : 'new'}
          onPress={() => onLook(name)}
        >
          {ICONS[name]}
          {title}
        </StepButton>
      ))}
    </div>
  );
}
