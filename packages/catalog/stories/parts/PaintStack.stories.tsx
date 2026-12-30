/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';

import { useState } from '#hooks';

import type { Color } from '../../../core/src/brands';
import type { Paint } from '../../../core/src/paint';
import { PaintStack } from '../../../meguri/src/paintsPart';
import { InPanel } from './inPanel';
import { useWords } from './useWords';

type Args = { title: string; paints: readonly Paint[]; color: Color | undefined };
/** Colors, gradients, patterns and pictures one over the other, the uppermost first: for a fill, a line or a border. */
const meta: Meta<Args> = {
  title: 'Parts/Panels/PaintStack',
  component: PaintStack,
  args: { title: 'Gradients and patterns', paints: [], color: '#4361ee' },
  render: function Kept({ title, paints, color }) {
    const [now, setNow] = useState(paints);
    const words = useWords();
    return (
      <InPanel>
        <PaintStack words={words} title={title} paints={now} color={color} onChange={setNow} />
      </InPanel>
    );
  },
};
export default meta;
type Story = StoryObj<Args>;

/** The plus adds the first one. */
export const Empty: Story = {};

export const Gradient: Story = {
  args: {
    paints: [
      {
        as: 'linear',
        angle: 135,
        stops: [
          { at: 0, color: '#ff5f6d' },
          { at: 1, color: '#7b61ff' },
        ],
      },
    ],
  },
};

/** A pattern over a color: with more than one, the buttons beside each change their order. */
export const TwoPaints: Story = {
  args: {
    paints: [
      { as: 'color', stops: [{ at: 0, color: '#d8f3dc' }] },
      { as: 'dots', angle: 45, gap: 12, size: 4, stops: [{ at: 0, color: '#40916c' }] },
    ],
  },
};
